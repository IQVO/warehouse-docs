---
id: index
title: Order Sourcing
sidebar_label: Order Sourcing
description: "Order Sourcing, a Core subdomain of the retail network: decides, as late as the promise allows, which vendor node and path fulfil each shipment group, and locks that choice once the node accepts the purchase order."
---

# Order Sourcing

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built; the model carries its as-built contracts, and identifiers (`Err...` names, routes, CloudEvents types) are the names the service uses. It also has an analytics read side (order-sourcing ADR 0013): `cmd/os-projector` projects this context's own topics into a separate analytical database, and `cmd/os-reports` serves the read-only `/reports/...` routes on `:8092`.
:::

<span className="badge-core">Core</span>

**Order Sourcing** (`order-sourcing`, code `OS`, CloudEvents tier `commerce`)
decides, as late as the promise allows, which node and path will actually
fulfil each shipment group of a customer order. It owns one aggregate,
**FulfillmentAssignment**. Assignments wait in a **virtual queue** where they
are re-optimised against current capacity and cost until their release point.
At release the group is sent to one vendor node, which for a vendor node means
a purchase order issued through `vendor-connectivity`. A rejection or an
expiry moves the group to another node. The node's acceptance **locks** the
assignment for good. When no node can still meet the promise's
`deliverByLatest`, the group becomes **UNSOURCEABLE** and goes back to
`delivery-promise` for a re-promise. Sourcing never breaks a promise silently.

Two operator levers sit on top. A versioned **SourcingPolicy** (a second, small aggregate)
adds a cross-region surcharge to the effective cost of a candidate and lets an in-region
candidate within a deviation percent of the cheapest win. And groups of one shopper and one
address that chose the opt-in `CONSOLIDATED` delivery day can be **merged at release** into one
carrier release with followers, when the policy allows it. Both are inert until a policy is
published: with no policy the ordering, the events and the views are unchanged.

:::info[What this pack describes]
- **Inbound:** nine Kafka topics of sibling contexts (orders, promises,
  purchase-order outcomes, delivery, topology, availability, departures,
  waves, scorecards) and a small REST surface for the network-ops planner
  (`GET /assignments`, `GET /assignments/{assignmentId}`,
  `POST /assignments/{assignmentId}/reoptimisations`) and for the sourcing policy
  (`GET /sourcing-policy`, `PUT /sourcing-policy`).
- **Outbound:** fifteen CloudEvents types: nine integration events
  (`com.retailnetwork.commerce.order-sourcing.assignment.*`, among them the
  consolidation event `FulfillmentReleaseWithdrawn`) on
  `retailnetwork.order-sourcing.events`, and six analytics-only events
  (`AssignmentsConsolidated`, `AssignmentsDeconsolidated`, the policy event
  `SourcingPolicyPublished` and three of the assignment events) on
  `retailnetwork.order-sourcing.analytics`. No synchronous call to any other
  context (`sync_calls: []`).
- **Not here:** the promise itself ([Delivery Promise](/network/contexts/delivery-promise/bounded-context-canvas)),
  the purchase-order protocol and its clock
  ([Vendor Connectivity](/network/contexts/vendor-connectivity/bounded-context-canvas)),
  and picking and packing, which the vendor does in its own building.
:::

## This context's pages

| Page | What it covers | ddd-crew tool it follows |
| --- | --- | --- |
| [Business Context](/network/contexts/order-sourcing/business-context) | The sourcing problem in plain language, actors, decisions, the real fulfillment networks, scope | — (narrative) |
| [Ubiquitous Language](/network/contexts/order-sourcing/ubiquitous-language) | Every term of this context and the neighbour terms it uses | glossary, from the [DDD Starter Modelling Process](https://github.com/ddd-crew/ddd-starter-modelling-process) (Define step) |
| [Core Domain Chart](/network/contexts/order-sourcing/core-domain-chart) | Why this context is Core | [core-domain-charts](https://github.com/ddd-crew/core-domain-charts) |
| [Bounded Context Canvas](/network/contexts/order-sourcing/bounded-context-canvas) | Purpose, classification, roles, every inbound and outbound message, decisions, open questions | [bounded-context-canvas](https://github.com/ddd-crew/bounded-context-canvas) v5 |
| [Context Map](/network/contexts/order-sourcing/context-map) | Every upstream and downstream neighbour with its pattern and channel | [context-mapping](https://github.com/ddd-crew/context-mapping) |
| [Aggregate Design Canvas](/network/contexts/order-sourcing/aggregate-design-canvas) | `FulfillmentAssignment`: states, invariants, policies, commands, events, read models | [aggregate-design-canvas](https://github.com/ddd-crew/aggregate-design-canvas) v1.1 |
| [Domain Events](/network/contexts/order-sourcing/domain-events) | The 15 published events with data fields and consumers; the 34 consumed events | — (CloudEvents catalogue) |
| [Domain Message Flow](/network/contexts/order-sourcing/domain-message-flow) | Happy path, refusal and re-promise, cancellation, across contexts | [domain-message-flow-modelling](https://github.com/ddd-crew/domain-message-flow-modelling) |
| [EventStorming](/network/contexts/order-sourcing/eventstorming) | Process-level boards with hotspots | [eventstorming-glossary-cheat-sheet](https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet) |
| [Use Cases](/network/contexts/order-sourcing/use-cases) | One section per command: trigger, adapter, flow, errors, events, idempotency | — (application layer) |
| [Class Diagram](/network/contexts/order-sourcing/class-diagram) | Proposed domain classes and the hexagonal ports and adapters | — (UML) |
| [Entity Relationship](/network/contexts/order-sourcing/entity-relationship) | Proposed Postgres schema, read-model and infrastructure tables | — (UML / ER) |
| [Sequence Diagrams](/network/contexts/order-sourcing/sequence-diagrams) | One runtime sequence per command use case, with outbox and version checks | — (UML) |

The REST contract is `apis/order-sourcing/openapi.yaml` (proposed, OpenAPI
3.0.3), rendered under the [API reference](/network/api-reference).

## Service and operations

- **Service:** [`IQVO/order-sourcing`](https://github.com/IQVO/order-sourcing) on `develop` (`62a2e03`,
  2026-10-26): binaries `cmd/api` (REST) and `cmd/mcp` (read-only MCP), and the console
  remote in `web/`.
- **Deployment:** wired in warehouse-infra develop: a `terraform/apps.yaml` entry
  (`database: true`, `frontend_remote: order_sourcing_mfe`) and `helm-values/order-sourcing.yaml`
  (MCP enabled, gateway path `/api/mcp/order-sourcing`). The cluster itself was not checked in this
  refresh.
- **Observability:** [service ADR 0008](https://github.com/IQVO/order-sourcing/blob/develop/docs/adr/0008-fleet-observability-standard.md),
  *Adopt the fleet observability standard*, Accepted 2026-10-26. Logs, metrics and traces leave
  over OTLP to the otel-collector (`OTEL_EXPORTER_OTLP_ENDPOINT`, chart default
  `otel-collector.observability.svc.cluster.local:4317`; `OTEL_SERVICE_NAME`). The Tier-2
  business counter is `sourcing.groups.sourced` (unit `{group}`, in
  `internal/adapters/outbound/telemetry/sourcing_metrics.go`), with attribute `outcome` = `queued`, `released`, `unsourceable` or `failed` and
  `reason` on the outcomes that are not a success. The dashboard queries it as `sourcing_groups_sourced_total` in warehouse-infra's
  `terraform/dashboards/contexts/order-sourcing.json`, by `outcome`.

## Elsewhere

- Read-only MCP server (service ADR 0006): `cmd/mcp`, a second binary serving Streamable HTTP
  on `:8090` with no auth; it sources this context's own reads and nothing that writes. Two
  tools: `get_assignment`, `list_assignments`. The gateway (Kong) exposes it at
  `/api/mcp/order-sourcing`, rewritten to the server's `/mcp` mount.
- Console remote (service ADR 0007): `web/`, a Vite + React Module Federation remote —
  federation container `order_sourcing_mfe`, gateway mount `/mfes/order-sourcing/`,
  dev/preview port `4019` — read-only screens over the existing REST reads, calling only this
  context's API.
- [Order assignment model](/network/network-model/order-assignment-model): the
  network-level worked example of queue, release, refusal and lock. This pack
  links to it rather than repeating it.
- [ADR 0002: promise and assignment are separate](/network/adr/0002-promise-and-assignment-are-separate)
  and [ADR 0005: vendor acceptance is the path lock](/network/adr/0005-vendor-acceptance-is-the-path-lock).
- [Strategic context map](/network/strategic-design/context-map) and
  [subdomain classification](/network/strategic-design/subdomain-classification).
- [Event standard (CloudEvents)](/network/strategic-design/event-standard-cloudevents).

## Changes since 2026-12-25

- **Undisrupted candidates first** ([ADR 0027](https://github.com/IQVO/order-sourcing/blob/develop/docs/adr/0027-undisrupted-candidates-first-opt-in.md)), **unreleased**: consumes the disruption events into a local copy. The policy field `avoidDisrupted` (default `false`) ranks undisrupted candidates first within a budget tier and never excludes one.
- **Outbox relay** (unreleased fix): a publish no longer waits out the 1 s batch timeout; no contract change.

Release state is read from the repository's release tags and `develop` on
2026-12-27. Released does not mean running: the cluster was not queried. The
network model and the strategic pages generated from it describe this; the other pages of
this context carry a section on each feature.
