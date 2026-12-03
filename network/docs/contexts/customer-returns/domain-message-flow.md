---
id: domain-message-flow
title: Domain Message Flow
sidebar_label: Domain Message Flow
description: "Domain Message Flow diagrams for Customer Returns: a physical return up to the restock, a returnless return, and cancellation and expiry."
---

# Domain Message Flow

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built ([`IQVO/customer-returns`](https://github.com/IQVO/customer-returns), decided by [ADR 0012](/network/adr/0012-customer-returns-is-a-bounded-context)); the model carries its as-built contracts, and identifiers (`Err...` names, routes, CloudEvents types) are the names the service uses. Where the model left a choice open, the service's own ADRs 0001 to 0005 record what it does.
:::

Following ddd-crew [Domain Message Flow Modelling](https://github.com/ddd-crew/domain-message-flow-modelling).
Every arrow is a message from the model, prefixed `cmd:`, `evt:` or `qry:`.
Quantities and identifiers in the notes are illustrative. Full types are on
[Domain Events](/network/contexts/customer-returns/domain-events).

## 1. A physical return

### 1a. The facts arrive, then the shopper asks

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant SF as storefront
    participant CO as customer-<br/>ordering
    participant NT as node-<br/>topology
    participant OS as order-<br/>sourcing
    participant CR as customer-returns
    CO->>CR: evt: CustomerOrderPlaced<br/>group PROMISED, prefix, lines
    NT->>CR: evt: NodeRegistered, NodeActivated<br/>a returns centre is ACTIVE
    NT->>CR: evt: ServiceAreaAssigned<br/>the region of the prefix
    OS->>CR: evt: FulfillmentReleasedToNode<br/>owner per item
    OS->>CR: evt: FulfillmentLocked<br/>the fulfilling node
    CO->>CR: evt: ShopperNoticeDecided<br/>family GROUP_DELIVERED
    SF->>CR: cmd: AuthorizeReturn<br/>2 lines, reason DEFECTIVE, prices declared
    Note over CR: decide: total above the threshold,<br/>the region has a returns centre
    CR-->>SF: 201 AUTHORIZED<br/>NEAREST_RETURNS_CENTER
    Note over CR: ReturnAuthorized
```

### 1b. Label and restock

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant SF as storefront
    participant CR as customer-returns
    participant OA as offer-<br/>availability
    SF->>CR: cmd: IssueLabel packageNo 1
    Note over CR: as built the reverse-label route<br/>is not available
    CR-->>SF: 422 label-unavailable
    Note over CR: when a graded outcome fits:<br/>ApplyOutcome, state RECEIVED
    CR->>OA: evt: ReturnCompleted<br/>1 restockable, 1 unsellable
    Note over OA: the owner listing gains 1
```

The first three steps are what happens today: the label route of
`shipping-and-tracking` is not in its `develop` contract. The last three
show the model's edge to `offer-availability`; nothing triggers `ApplyOutcome`
until `vendor-connectivity` publishes the graded outcome.

## 2. A returnless return

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant SF as storefront
    participant CR as customer-returns
    SF->>CR: cmd: AuthorizeReturn<br/>1 line, price 900 cents, DROP_OFF
    Note over CR: decide: every price known,<br/>total within 1500 cents
    CR-->>SF: 201 CLOSED_KEEP, disposition KEEP
    Note over CR: ReturnAuthorized<br/>without destinationNodeId
    SF->>CR: cmd: IssueLabel
    CR-->>SF: 409 illegal-transition
```

## 3. Cancellation and expiry

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant SF as storefront
    participant CR as customer-returns
    SF->>CR: cmd: CancelReturn
    alt AUTHORIZED and not expired
        CR-->>SF: 200 CANCELLED
        Note over CR: ReturnCancelled<br/>reason SHOPPER_REQUESTED
    else AUTHORIZED and past expiresAt
        CR-->>SF: 200 CANCELLED
        Note over CR: ReturnCancelled<br/>reason EXPIRED
    else any other state
        CR-->>SF: 409 illegal-transition
    end
    SF->>CR: qry: GetReturnAuthorization<br/>on an expired, untouched authorization
    Note over CR: LazyExpiry cancels it on this read
    CR-->>SF: 200 CANCELLED
```

## 4. An agent reads a return authorization (MCP or A2A)

One flow for both agent surfaces: the MCP tool `get_return_authorization` and
the A2A skill of the same name front the `GetReturnAuthorization` use case the
REST `GET` answers. Nothing is written on either path.

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant AG as agent client
    participant AR as Agent Router<br/>/api/mcp or /api/a2a
    participant CR as customer-returns<br/>cmd/mcp or cmd/a2a
    participant R as AuthorizationRepo
    AG->>AR: qry: get_return_authorization ret-0f3a91<br/>MCP tool or A2A skill
    AR->>CR: rewritten to /mcp (port 8090)<br/>or / (port 8093)
    CR->>R: GetReturnAuthorization
    R-->>CR: the authorization, or not found
    alt known id
        CR-->>AG: the view: disposition, state, lines,<br/>tracking numbers, expiry
    else unknown id
        CR-->>AG: tool error not-found,<br/>or A2A problem 404 not-found
    end
    Note over AG,CR: L1 on both surfaces: no write, no event, no outbox row
```

Source: `internal/adapters/inbound/mcp/tools.go` and `resources.go`,
`cmd/mcp/router.go`, `internal/adapters/inbound/a2a/skills.go` and `server.go`,
`cmd/a2a/router.go` (service `develop` `5f2d5e6`, read 2026-12-02); the routes
from the chart's `mcp-route.yaml` and `a2a-route.yaml` (Agent Router,
warehouse-infra ADR 0014 and 0015).
Omits: the `list_return_authorizations` tool (the same `ListReturnAuthorizations`
use case as the REST list), the Kong edge on `localhost:8000`, which serves
neither route (the Agent Router's host edge is `localhost:8010`), the A2A
one-line summary text part, and the REST `GET` that answers the same view.

Derived from: model.yaml → contexts[customer-returns].policies
(`DispositionDecidedAtAuthorization`, `ReturnlessKeep`, `ReverseLabelCall`,
`FirstFittingOutcomeCompletes`, `LazyExpiry`), .publishes, .consumes;
contexts[offer-availability].policies[RestockOnReturnCompleted]; section 4
from the service's MCP and A2A adapters (service ADRs 0006, 0009, 0011).
