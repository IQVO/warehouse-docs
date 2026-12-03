---
id: use-cases
title: Use Cases
sidebar_label: Use Cases
description: "One application service per Customer Returns command, with preconditions, main flow, errors mapped to HTTP, events and idempotency."
---

# Use Cases

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built ([`IQVO/customer-returns`](https://github.com/IQVO/customer-returns), decided by [ADR 0012](/network/adr/0012-customer-returns-is-a-bounded-context)); the model carries its as-built contracts, and identifiers (`Err...` names, routes, CloudEvents types) are the names the service uses. Where the model left a choice open, the service's own ADRs 0001 to 0005 record what it does.
:::

One application service per command in
`contexts[customer-returns].aggregates[*].commands`, under
`internal/application/usecases`. Runtime views of the key ones are on
[Sequence Diagrams](/network/contexts/customer-returns/sequence-diagrams).
Reads (`GetReturnAuthorization`, `ListReturnAuthorizations`) go to the
repository; a read of an expired, untouched authorization cancels it first
(`LazyExpiry`). The same two reads back the MCP tools and the A2A skill; see
[Reads over REST, MCP and A2A](#reads-over-rest-mcp-and-a2a).

## Conventions for every use case

- **Errors** are RFC 9457 `application/problem+json`: validation and refused
  preconditions `422`, conflict or state `409`, not found `404`, stale version `409`.
- **Idempotency-Key** on every `POST` (1 to 128 printable ASCII characters).
  A repeat with the same key replays the first response; the same key on a
  different request is `409 idempotency-key-reused`.
- **One transaction** per use case: the aggregate change, its outbox rows,
  and (for consumers) the inbox row commit together.
- **Read models are local.** `OrderGroupView` and `ReturnsNetworkView` are
  read inside the use case; the only call that leaves the context is the
  reverse-label call of `IssueLabel`, made before the transaction.

| Model error | HTTP | Problem `type` |
| --- | --- | --- |
| `ErrGroupNotShipped` | 422 | `group-not-shipped` |
| `ErrUnknownLine` | 422 | `validation-failed` |
| `ErrNoReturnDestination` | 422 | `no-return-destination` |
| `ErrLabelUnavailable` | 422 | `label-unavailable` |
| `ErrAuthorizationExpired` | 422 | `authorization-expired` |
| `ErrValidation`, `ErrNotFound`, `ErrIllegalTransition`, `ErrConcurrentUpdate` | 422, 404, 409, 409 | the shared slugs from `conventions.errors` |

## AuthorizeReturn

- **Actor / trigger:** the shopper through the storefront. REST `POST /return-authorizations`.
- **Preconditions:** the group is `SHIPPED` or `DELIVERED` in `OrderGroupView`.
- **Flow:**
  1. Read the group from `OrderGroupView`; an unknown or not yet shipped
     group is refused.
  2. Resolve each requested `lineNo` against the placed group; the quantity
     is the quantity placed on that line, the price is the caller's, the
     `ownerRef` comes from the sourcing release fact.
  3. Read the two possible destinations from `ReturnsNetworkView`: the
     `ACTIVE` returns centre of the region of the group's destination prefix,
     and the node that fulfilled the group.
  4. Decide the disposition (`DispositionDecidedAtAuthorization`): `KEEP`,
     else `NEAREST_RETURNS_CENTER`, else `ORIGIN_NODE`, else refuse.
  5. Create the authorization: `AUTHORIZED`, or `CLOSED_KEEP` at once for
     `KEEP`. `expiresAt` is `authorizedAt` plus 30 days. Save it and write
     `ReturnAuthorized` to the outbox.
- **Errors:** `ErrGroupNotShipped`, `ErrUnknownLine`, `ErrNoReturnDestination`,
  `ErrValidation` (line count, method, a `PICKUP` without a valid window).
- **Events:** `ReturnAuthorized`, for every disposition.
- **Idempotency:** the `Idempotency-Key` replays the first answer of a request
  that succeeded. A lagging view is retried with the same key and the same
  body.

## IssueLabel

- **REST:** `POST /return-authorizations/{authorizationId}/labels`, body `packageNo` 1 to 5.
- **Preconditions:** the authorization is `AUTHORIZED`, not expired, and its
  disposition is not `KEEP`.
- **Flow:**
  1. Load the authorization; cancel it if expired (`LazyExpiry`).
  2. Ask `shipping-and-tracking`'s reverse-label route for the label of the
     package, outside the transaction (`ReverseLabelCall`).
  3. In one transaction re-read the aggregate, link the tracking number and
     write `ReturnLabelIssued` to the outbox.
- **Errors:** `ErrLabelUnavailable` (the route is not configured, or answered
  anything but a tracking number), `ErrAuthorizationExpired`,
  `ErrIllegalTransition`, `ErrValidation` (a sixth package), `ErrNotFound`.
- **Events:** `ReturnLabelIssued`, once per package.
- **As built:** the route is not in `shipping-and-tracking`'s `develop`
  contract, so this use case answers `label-unavailable`.

## CancelReturn

- **REST:** `POST /return-authorizations/{authorizationId}/cancellations`.
- **Flow:** `AUTHORIZED → CANCELLED`. The reason is `SHOPPER_REQUESTED`, or
  `EXPIRED` when the authorization is past `expiresAt` at that instant.
- **Errors:** `ErrIllegalTransition` (any state other than `AUTHORIZED`),
  `ErrNotFound`.
- **Events:** `ReturnCancelled`.

## ApplyOutcome

- **Trigger:** the consumer of the vendor's graded outcome (no HTTP). Not
  triggered today: the producer's event is not on `develop`
  (`FirstFittingOutcomeCompletes`).
- **Flow:** split the outcome lines into the ones the authorization covers
  and the ones it never did. When the authorization is open (`AUTHORIZED` or
  `IN_TRANSIT`) and at least one line is covered, apply the covered lines:
  the state becomes `RECEIVED` and `ReturnCompleted` is written to the
  outbox with the authorized lines only. Record the whole outcome on
  `ReturnOutcomeFacts`, the other lines flagged unexpected.
- **Errors:** none returned. An outcome for an unknown or closed
  authorization is recorded and acknowledged.
- **Events:** `ReturnCompleted`.
- **Idempotency:** the CloudEvents `id` in the inbox.

## MarkInTransit / MarkPickupFailed

- **Trigger:** none as built. Both are transitions of the aggregate
  (`AUTHORIZED → IN_TRANSIT`, `AUTHORIZED → PICKUP_FAILED`) with no route and
  no consumer.
- **Events:** none.

## Reads over REST, MCP and A2A

- **Use cases:** `GetReturnAuthorization` and `ListReturnAuthorizations`
  (`internal/application/usecases/queries.go`). REST, MCP and A2A call the same
  two; there is no agent-only read and no agent write (service ADRs 0006, 0009
  and 0011, read on `develop` `5f2d5e6` on 2026-12-02).
- **REST:** `GET /return-authorizations/{authorizationId}` and
  `GET /return-authorizations?orderId=` (keyset pages of 20 by default, at most
  100).
- **MCP** (`cmd/mcp`, port 8090, Streamable HTTP at `/api/mcp/customer-returns`
  through the Agent Router): tools `get_return_authorization` (argument
  `authorizationId`) and `list_return_authorizations` (`orderId`, optional
  `cursor` and `limit`), both L1 with `readOnlyHint`. The one resource template,
  `warehouse://customer-returns/return-authorizations/{authorizationId}`, loads
  the same authorization without a tool call, and the prompt
  `review_return_authorization` names both tools without calling them.
- **A2A** (`cmd/a2a`, port 8093, JSON-RPC 2.0 at `/api/a2a/customer-returns`
  through the Agent Router): one skill, `get_return_authorization` (argument
  `authorizationId`, tag `authority:L1`), answering the authorization as a data
  part plus a one-line summary; an unknown id is a `404 not-found` problem.
- **Errors:** the REST slugs above, as tool errors and as A2A problems
  (`not-found`, `validation-failed`; `internal-error` never leaks its cause).
- **Not exposed:** `AuthorizeReturn`, `IssueLabel`, `CancelReturn` and
  `ApplyOutcome` have no tool and no skill; they stay REST-only and
  consumer-only.

## Read-model consumers

- `CustomerOrderPlaced` and `ShopperNoticeDecided` feed `OrderGroupView`.
- `NodeRegistered`, `NodeActivated`, `NodeSuspended`, `NodeRetired` and
  `ServiceAreaAssigned` feed the node and prefix halves of `ReturnsNetworkView`.
- `FulfillmentReleasedToNode` and `FulfillmentLocked` feed its origin half.
- Each is idempotent on the CloudEvents `id`; a stale `assignmentVersion` is
  a no-op.
