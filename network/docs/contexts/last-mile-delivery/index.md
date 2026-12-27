---
id: index
title: Last-Mile Delivery
sidebar_label: Last-Mile Delivery
description: "The Last-Mile Delivery context as built: it runs the network's delivery stations, publishes delivery waves the promise relies on, plans DSP routes, records every delivery attempt, assigns day-of stop ETA windows at route start and learns a delivery-point profile per stop."
---

# Last-Mile Delivery

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built; the model carries its as-built contracts, and identifiers (`Err...` names, routes, CloudEvents types) are the names the service uses. It also has an analytics read side (last-mile-delivery ADR 0012): `cmd/lm-projector` projects this context's own topics into a separate analytical database, and `cmd/lm-reports` serves the read-only `/reports/...` routes on `:8092`, including the day-of ETA-window report of ADR 0013.
:::

<span className="badge-supporting">Supporting</span> &nbsp; tier `logistics` · code `LM`

**Last-Mile Delivery** runs each delivery station of the network. A delivery
station is a network-operated node (see
[ADR 0004](/network/adr/0004-parcel-nodes-are-network-operated)). The context
publishes **delivery waves**: dispatch slots with an induct cutoff, a delivery
window and a stop capacity. `delivery-promise` and `order-sourcing` plan the
last leg of every path on those waves. When a load arrives at a station from
`linehaul-transportation`, the context inducts each package into the earliest
wave that still has room. It plans routes for independent **Delivery Service
Partners** (DSPs) within each van's stop capacity, and it records every
delivery attempt as `DELIVERED` or `FAILED`, with an optional
driver-reported category (`outcomeDetail`, last-mile-delivery ADR 0014). A
failed package goes into the next wave. After three failures it goes back to
the sender. At route start it assigns each stop a **day-of ETA window** of at
most two hours, spread linearly over what is left of the wave's delivery
window (ADR 0013), and it learns a **delivery-point profile** per opaque stop
key that flags a point after two counted failed attempts. The context owns
four aggregates: `DeliveryWave`, `Route`, `DeliveryServicePartner` and
`DeliveryPointProfile`.

:::info[What its own pages describe]
- **Inbound:** REST commands from the station planner (`/waves`, `/routes`)
  and from the DSP driver app (`/routes/{routeId}/starts`,
  `/routes/{routeId}/attempts`); `LoadArrived` from
  `linehaul-transportation`; `NodeRegistered` and `ServiceAreaAssigned` from
  `node-topology`.
- **Outbound:** eleven CloudEvents types on `retailnetwork.last-mile-delivery.events`.
  `delivery-promise` and `order-sourcing` consume the wave events.
  `shipping-and-tracking` consumes the out-for-delivery, stop-ETA-window,
  attempt and delivery-point-flag events.
  The context makes no synchronous call.
- **Not here:** addresses and other PII (confined to `customer-ordering` and
  `shipping-and-tracking`, [ADR 0006](/network/adr/0006-pii-confinement)), the
  customer-visible timeline, and the promise itself. A flagged delivery point
  changes no route, no ETA and no promise, and the day-of window never
  reaches `delivery-promise`.
:::

## This context's pages

| Page | ddd-crew tool / notation | What it answers |
| --- | --- | --- |
| [Business Context](/network/contexts/last-mile-delivery/business-context) | Business context (DDD Starter Modelling Process, Understand / Discover) | Why the doorstep is its own context, who acts, what is out of scope |
| [Ubiquitous Language](/network/contexts/last-mile-delivery/ubiquitous-language) | Glossary (Bounded Context Canvas, Ubiquitous Language) | Delivery Wave, Induction, Route, DSP, Delivery Attempt and the neighbour terms used here |
| [Core Domain Chart](/network/contexts/last-mile-delivery/core-domain-chart) | [Core Domain Charts](https://github.com/ddd-crew/core-domain-charts) | Why the context is Supporting |
| [Bounded Context Canvas](/network/contexts/last-mile-delivery/bounded-context-canvas) | [Bounded Context Canvas v5](https://github.com/ddd-crew/bounded-context-canvas) | Purpose, roles, every inbound and outbound message, decisions, open questions |
| [Context Map](/network/contexts/last-mile-delivery/context-map) | [Context Mapping](https://github.com/ddd-crew/context-mapping) | Every upstream and downstream neighbour, with pattern and channel |
| [Aggregate Design Canvas](/network/contexts/last-mile-delivery/aggregate-design-canvas) | [Aggregate Design Canvas v1.1](https://github.com/ddd-crew/aggregate-design-canvas) | `DeliveryWave`, `Route`, `DeliveryServicePartner`, `DeliveryPointProfile`: states, invariants, commands, events |
| [Domain Events](/network/contexts/last-mile-delivery/domain-events) | CloudEvents catalogue ([event standard](/network/strategic-design/event-standard-cloudevents)) | The twenty-two published and five consumed events, with full types and payloads |
| [Domain Message Flow](/network/contexts/last-mile-delivery/domain-message-flow) | [Domain Message Flow Modelling](https://github.com/ddd-crew/domain-message-flow-modelling) | Arrival to doorstep, and the failed-attempt path |
| [EventStorming](/network/contexts/last-mile-delivery/eventstorming) | [EventStorming glossary & cheat sheet](https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet) | Process-level boards with policies, read models and hotspots |
| [Use Cases](/network/contexts/last-mile-delivery/use-cases) | Application services (hexagonal) | One section per command: trigger, adapter, flow, errors, events, idempotency |
| [Class Diagram](/network/contexts/last-mile-delivery/class-diagram) | UML class diagram + ports and adapters | The proposed Go domain model and package layout |
| [Entity Relationship](/network/contexts/last-mile-delivery/entity-relationship) | ER diagram | The proposed Postgres schema, outbox and inbox |
| [Sequence Diagrams](/network/contexts/last-mile-delivery/sequence-diagrams) | UML sequence diagrams | Adapter → use case → aggregate → repository → outbox for every command |

## Service and operations

- **Service:** [`IQVO/last-mile-delivery`](https://github.com/IQVO/last-mile-delivery) on `develop` (`f77cc6a`,
  2026-10-26): binaries `cmd/api` (REST) and `cmd/mcp` (read-only MCP), and the console
  remote in `web/`.
- **Deployment:** wired in warehouse-infra develop: a `terraform/apps.yaml` entry
  (`database: true`, `frontend_remote: last_mile_mfe`) and `helm-values/last-mile-delivery.yaml`
  (MCP enabled, gateway path `/api/mcp/last-mile-delivery`). The cluster itself was not checked in this
  refresh.
- **Observability:** [service ADR 0008](https://github.com/IQVO/last-mile-delivery/blob/develop/docs/adr/0008-fleet-observability-standard.md),
  *Adopt the fleet observability standard*, Accepted 2026-10-26. Logs, metrics and traces leave
  over OTLP to the otel-collector (`OTEL_EXPORTER_OTLP_ENDPOINT`, chart default
  `otel-collector.observability.svc.cluster.local:4317`; `OTEL_SERVICE_NAME`). The Tier-2
  business counter is `last_mile_delivery.package.attempted` (unit `{package}`, in
  `internal/adapters/outbound/telemetry/attempt_metrics.go`), with attribute `outcome` = `delivered`, `failed` or `rejected` and
  `reason` on the outcomes that are not a success. The dashboard queries it as `last_mile_delivery_package_attempted_total` in warehouse-infra's
  `terraform/dashboards/contexts/last-mile-delivery.json`, by `outcome`.

## Elsewhere

- Read-only MCP server (service ADR 0006): `cmd/mcp`, a second binary serving Streamable HTTP
  on `:8090` with no auth; it sources this context's own reads and nothing that writes. Three
  tools: `get_route`, `get_wave_stops`, `list_waves`. The gateway (Kong) exposes it at
  `/api/mcp/last-mile-delivery`, rewritten to the server's `/mcp` mount.
- Console remote (service ADR 0007): `web/`, a Vite + React Module Federation remote —
  federation container `last_mile_mfe`, gateway mount `/mfes/last-mile-delivery/`, dev/preview
  port `4014` — read-only screens over the existing REST reads, calling only this context's
  API.
- REST contract (as built, from the service repository): `apis/last-mile-delivery/openapi.yaml`, listed
  under the [API reference](/network/api-reference).
- Strategic view: [context map](/network/strategic-design/context-map),
  [subdomain classification](/network/strategic-design/subdomain-classification),
  [domain message flows](/network/strategic-design/domain-message-flows).
- How waves enter a promise: [promise model](/network/network-model/promise-model)
  and [ADR 0008](/network/adr/0008-capacity-held-at-promise-time).
- Station nodes and service areas: [node model](/network/network-model/node-model).

## Changes since 2026-12-25

- **Route offers** ([ADR 0025](https://github.com/IQVO/last-mile-delivery/blob/develop/docs/adr/0025-route-offers-and-the-cascade.md)): a route planned without a `dspId` is offered to ranked partners, one open offer at a time. Release `v0.1.15` carries only the first step (a route can be planned unassigned); offers, expiry, the offer panel and the events `RouteOffered`, `RouteOfferAccepted`, `RouteOfferDeclined`, `RouteOfferExpired`, `RouteUncovered` are **unreleased**. Do not deploy `v0.1.15` for this feature.
- **Delivery hold before induction** ([ADR 0026](https://github.com/IQVO/last-mile-delivery/blob/develop/docs/adr/0026-delivery-hold-before-induction.md)), **unreleased**: consumes `DeliveryChangeRequested` and answers `DeliveryHoldAccepted` or `DeliveryHoldRefused`. warehouse-infra's `helm-values/last-mile-delivery.yaml` does not set `config.customerOrderingConsumerGroup`, which the chart requires.
- **Late label** (unreleased): a delivery hold is also applied when the label arrives after the package.
- **Route release and close** (`RouteReleased`, `PackageNotAttempted`), **released** in `v0.1.14`: older than this work and now in the model.
- **Outbox relay** (unreleased fix): a publish no longer waits out the 1 s batch timeout; no contract change.

Release state is read from the repository's release tags and `develop` on
2026-12-27. Released does not mean running: the cluster was not queried. The
network model and the strategic pages generated from it describe this; the other pages of
this context carry a section on each feature.
