---
id: bounded-context-canvas
title: Bounded Context Canvas
sidebar_label: Bounded Context Canvas
description: The ddd-crew Bounded Context Canvas v5 for Last-Mile Delivery, with every inbound and outbound message taken from the model.
---

# Bounded Context Canvas

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built; the model carries its as-built contracts, and identifiers (`Err...` names, routes, CloudEvents types) are the names the service uses.
:::

Following the ddd-crew [Bounded Context Canvas v5](https://github.com/ddd-crew/bounded-context-canvas).
Every message row maps to a `rest` route, an `inbound` row, a `publishes` or a
`consumes` entry of `contexts[last-mile-delivery]` in the model.

## Canvas at a glance

Two pictures of the sections below, laid out like the ddd-crew canvas:
first the inbound collaborators feeding this context (purpose, domain roles
and the business decisions it enforces), then the outbound collaborators it
notifies. Arrows follow the message type: **solid blue** commands (`cmd`),
**dotted green** queries (`qry`), **thick orange** events (`evt`); each arrow
names its channel and the messages it carries. Box shapes mark the
collaborator kind: rounded = people or apps; blue = sibling bounded context;
dashed = published with no context consumer (analytics only). Channel names on
the arrows are abbreviated (REST, Kafka); the Inbound and Outbound
Communication tables carry the exact route, topic and CloudEvents type for
every message.

### Inbound

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 14, "rankSpacing": 40, "padding": 6}}}%%
flowchart LR
    classDef bc fill:#fff3bf,stroke:#e67700,stroke-width:1.5px,color:#000
    classDef card fill:#fff9db,stroke:#f08c00,color:#000,text-align:left
    classDef ctx fill:#e7f5ff,stroke:#1c7ed6,color:#000
    classDef actor fill:#fff4e6,stroke:#e8590c,color:#000
    classDef ext fill:#ffe3e3,stroke:#c92a2a,color:#000
    classDef self fill:#f1f3f5,stroke:#868e96,color:#000
    classDef none fill:#f8f9fa,stroke:#adb5bd,stroke-dasharray:5 5,color:#495057
    subgraph IN["Inbound - who commands, queries or feeds it"]
        direction TB
        in0(["Station planner"]):::actor
        in1(["DSP driver app"]):::actor
        in2["linehaul-transportation"]:::ctx
        in3["node-topology"]:::ctx
    end
    subgraph BC["last-mile-delivery - Supporting - logistics tier"]
        direction TB
        purpose["<b>Purpose</b><br/>Runs each delivery station: publishes<br/>delivery waves - induct cutoff, delivery<br/>window, stop capacity - that the promise<br/>relies on, plans DSP routes, records<br/>every delivery attempt."]:::card
        roles["<b>Domain roles</b><br/>- Execution: routes and attempts<br/>- Specification: wave capacity"]:::card
        rules["<b>Business decisions it enforces</b><br/>- A package joins the earliest wave it<br/>arrived in time for that has stops left<br/>- A route never exceeds its van capacity<br/>- A package is delivered at most once<br/>- A failed attempt goes to the next wave,<br/>three failures return it to sender"]:::card
    end
    in0 -->|"cmd - REST<br/>ScheduleWave, CloseInduction,<br/>DispatchWave, PlanRoute,<br/>ContractPartner"| BC
    in0 -.->|"qry - REST<br/>List waves"| BC
    in1 -->|"cmd - REST<br/>StartRoute, RecordAttempt"| BC
    in2 ==>|"evt - Kafka<br/>LoadArrived"| BC
    in3 ==>|"evt - Kafka<br/>NodeRegistered,<br/>ServiceAreaAssigned"| BC
    linkStyle 0 stroke:#1971c2,stroke-width:1.5px
    linkStyle 1 stroke:#2f9e44,stroke-width:1.5px
    linkStyle 2 stroke:#1971c2,stroke-width:1.5px
    linkStyle 3 stroke:#e8590c,stroke-width:2.5px
    linkStyle 4 stroke:#e8590c,stroke-width:2.5px
    class BC bc
```

Derived from: model.yaml → `contexts[last-mile-delivery].inbound`, `.rest`,
`.consumes`, `.purpose`, `.roles`, `.business_decisions`.

### Outbound

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 14, "rankSpacing": 40, "padding": 6}}}%%
flowchart LR
    classDef bc fill:#fff3bf,stroke:#e67700,stroke-width:1.5px,color:#000
    classDef card fill:#fff9db,stroke:#f08c00,color:#000,text-align:left
    classDef ctx fill:#e7f5ff,stroke:#1c7ed6,color:#000
    classDef actor fill:#fff4e6,stroke:#e8590c,color:#000
    classDef ext fill:#ffe3e3,stroke:#c92a2a,color:#000
    classDef self fill:#f1f3f5,stroke:#868e96,color:#000
    classDef none fill:#f8f9fa,stroke:#adb5bd,stroke-dasharray:5 5,color:#495057
    BC["<b>last-mile-delivery - Supporting - logistics tier</b>"]:::bc
    subgraph OUT["Outbound - whom it notifies"]
        direction TB
        out0["delivery-promise"]:::ctx
        out1["order-sourcing"]:::ctx
        out2["shipping-and-tracking"]:::ctx
        out3["analytics only<br/>no context consumer"]:::none
    end
    BC ==>|"evt - Kafka<br/>retailnetwork.last-mile-delivery.events<br/>DeliveryWaveScheduled,<br/>DeliveryWaveCapacityChanged"| out0
    BC ==>|"evt - Kafka<br/>DeliveryWaveScheduled,<br/>DeliveryWaveCapacityChanged"| out1
    BC ==>|"evt - Kafka<br/>PackageOutForDelivery,<br/>DeliveryAttempted"| out2
    BC ==>|"evt - Kafka<br/>DeliveryWaveCancelled,<br/>RoutePlanned"| out3
    linkStyle 0 stroke:#e8590c,stroke-width:2.5px
    linkStyle 1 stroke:#e8590c,stroke-width:2.5px
    linkStyle 2 stroke:#e8590c,stroke-width:2.5px
    linkStyle 3 stroke:#e8590c,stroke-width:2.5px
```

Derived from: model.yaml → `contexts[last-mile-delivery].publishes`
(`consumers`), `.sync_calls` (empty).

Both diagrams omit assumptions, verification metrics, open questions and the
ubiquitous language (sections below), and the relationship pattern per
message (see the tables). The outbound picture has no command or query
arrow because the model gives this context no `sync_calls`.

## Name

**Last-Mile Delivery** (`last-mile-delivery`, code `LM`, CloudEvents tier
`logistics`).

## Purpose

Runs each delivery station: publishes delivery waves (induct cutoff, delivery
window, stop capacity) that the promise relies on, plans routes for delivery
service partners, and records every delivery attempt.

In practice the context:

- keeps one `DeliveryWave` per dispatch slot of a station and service date,
  and publishes its capacity for `delivery-promise` and `order-sourcing`;
- inducts every package of a load that arrives at a station into the earliest
  eligible wave (`InductOnArrival`);
- plans one `Route` per DSP van in a wave, never above the van's stop
  capacity;
- records each attempt, re-inducts a failed package into the next wave
  (`RetryNextWave`), and tells `shipping-and-tracking` what happened.

It never sees an address ([ADR 0006](/network/adr/0006-pii-confinement)).

## Strategic Classification

| Axis | Verdict |
| --- | --- |
| **Domain** | <span className="badge-supporting">Supporting</span> See [Core Domain Chart](/network/contexts/last-mile-delivery/core-domain-chart). |
| **Business Model** | Cost reducer and experience creator (the doorstep). |
| **Evolution** | Custom-built. |

## Domain Roles

| Role | Applies? | Evidence in the model |
| --- | --- | --- |
| **Execution (routes and attempts)** | **Yes, primary** | `Route` with `PlanRoute`, `StartRoute`, `RecordAttempt`, `CompleteRoute`; `DeliveryWave` with `InductPackage`, `DispatchWave` |
| **Specification (wave capacity)** | **Yes** | `DeliveryWave` publishes `inductCutoffAt`, the window and `stopCapacity`; two Core contexts plan on it |
| Gateway / ACL | No | It talks to no external system. The DSP driver app calls its REST API |
| Analysis | No | No scorecard or optimisation is modelled |

## Inbound Communication

| Collaborator | Message | Type | Channel | Relationship |
| --- | --- | --- | --- | --- |
| Station planner (person) | `ScheduleWave` | Command | REST `POST /waves` | UI on Open Host |
| Station planner | `CloseInduction` | Command | REST `POST /waves/{waveId}/induction-closures` | UI on Open Host |
| Station planner | `DispatchWave` | Command | REST `POST /waves/{waveId}/dispatches` | UI on Open Host |
| Station planner | `PlanRoute` | Command | REST `POST /routes` | UI on Open Host |
| Station planner | List waves | Query | REST `GET /waves?stationNodeId=&serviceDate=` | UI on Open Host |
| Station planner | `ContractPartner` | Command | REST `POST /partners` | UI on Open Host |
| DSP driver app (external organisation) | `StartRoute` | Command | REST `POST /routes/{routeId}/starts` | UI on Open Host |
| DSP driver app | `RecordAttempt` | Command | REST `POST /routes/{routeId}/attempts` | UI on Open Host |
| `linehaul-transportation` | `LoadArrived` | Event | Kafka `retailnetwork.linehaul-transportation.events`, type `com.retailnetwork.logistics.linehaul-transportation.load.LoadArrived` | Customer/Supplier (we are the Customer) |
| `node-topology` | `NodeRegistered` | Event | Kafka `retailnetwork.node-topology.events`, type `com.retailnetwork.logistics.node-topology.node.NodeRegistered` | Conformist |
| `node-topology` | `ServiceAreaAssigned` | Event | Kafka `retailnetwork.node-topology.events`, type `com.retailnetwork.logistics.node-topology.servicearea.ServiceAreaAssigned` | Conformist |

The model's planner `inbound` row names `ScheduleWave`, `PlanRoute` and
`DispatchWave`. The `CloseInduction`, list-waves and `ContractPartner` rows
come from the context's `rest` list, which has no matching `inbound` row.
The caller shown for them is this page's reading and is listed as an open
question below.

## Outbound Communication

| Collaborator | Message | Type | Channel | Relationship |
| --- | --- | --- | --- | --- |
| `delivery-promise`, `order-sourcing` | `DeliveryWaveScheduled` | Event | Kafka `retailnetwork.last-mile-delivery.events`, type `com.retailnetwork.logistics.last-mile-delivery.wave.DeliveryWaveScheduled` | Open Host + Published Language (they are Conformist) |
| `delivery-promise`, `order-sourcing` | `DeliveryWaveCapacityChanged` | Event | Kafka `retailnetwork.last-mile-delivery.events`, type `com.retailnetwork.logistics.last-mile-delivery.wave.DeliveryWaveCapacityChanged` | Open Host + Published Language (they are Conformist) |
| analytics only | `DeliveryWaveCancelled` | Event | Kafka `retailnetwork.last-mile-delivery.events`, type `com.retailnetwork.logistics.last-mile-delivery.wave.DeliveryWaveCancelled` | Published Language, no context consumer |
| analytics only | `RoutePlanned` | Event | Kafka `retailnetwork.last-mile-delivery.events`, type `com.retailnetwork.logistics.last-mile-delivery.route.RoutePlanned` | Published Language, no context consumer |
| `shipping-and-tracking` | `PackageOutForDelivery` | Event | Kafka `retailnetwork.last-mile-delivery.events`, type `com.retailnetwork.logistics.last-mile-delivery.route.PackageOutForDelivery` | Open Host + Published Language (it is Conformist) |
| `shipping-and-tracking` | `DeliveryAttempted` | Event | Kafka `retailnetwork.last-mile-delivery.events`, type `com.retailnetwork.logistics.last-mile-delivery.route.DeliveryAttempted` | Open Host + Published Language (it is Conformist) |
| — | (no synchronous call) | — | `sync_calls: []` | — |

Full message details: [Domain Events](/network/contexts/last-mile-delivery/domain-events).
Relationship reasoning: [Context Map](/network/contexts/last-mile-delivery/context-map).

## Ubiquitous Language

Full glossary: [Ubiquitous Language](/network/contexts/last-mile-delivery/ubiquitous-language).
Top terms: **Last Mile**, **Delivery Wave** (induct cutoff, delivery window,
stop capacity), **Induction**, **Route**, **Delivery Service Partner (DSP)**,
**Delivery Attempt** (`DELIVERED` or `FAILED`).

## Business Decisions

1. **Earliest eligible wave.** A package joins the earliest wave whose induct
   cutoff it arrived before and that has stop capacity left
   (`InductOnArrival`; `ErrInductionClosed`, `ErrWaveFull`).
2. **Van capacity is a hard limit.** A route never exceeds its van's stop
   capacity (`ErrRouteOverCapacity`), and a partner's van capacity is greater
   than zero (`ErrInvalidVanCapacity`).
3. **Delivered once.** A package is delivered at most once
   (`ErrAlreadyDelivered`). An attempt is recorded only on a route that is out
   for delivery (`ErrRouteNotStarted`).
4. **Fail forward.** A `FAILED` attempt re-inducts the package into the next
   wave. Three failures return it to sender (`RetryNextWave`).
5. **Waves are well-formed.** `inductCutoffAt < windowStart < windowEnd`
   (`ErrInvalidWaveTimes`), and assigned stops never exceed stops
   (`ErrWaveFull`).
6. **Capacity is published, never asked for.** The promise and sourcing
   contexts read waves from events; there is no query on their hot path
   (model integration rule).

## Assumptions

- `LoadArrived` with a `destinationNodeId` that is a delivery station is the
  only signal that packages are at the station. There is no station-side
  arrival scan in the model.
- `NodeRegistered` (`nodeType = DELIVERY_STATION`) is enough to know which
  nodes are stations. The model feeds no node status events to this context.
- A partner has one van capacity, expressed in stops ("van capacity of the
  partner").
- The DSP driver app can reach the REST API while on the road. The model has
  no offline or batch attempt upload.
- Every consumer is idempotent on the CloudEvents `id`, and every published
  event leaves through a transactional outbox (model `integration_rules`).
- A package whose destination postal prefix is a `CARRIER_HANDOFF` service area
  is never inducted into a wave: it takes no stop capacity and raises no
  event, and the counter `last_mile_delivery.carrier_area.skipped` counts it
  (last-mile-delivery ADR 0015).

## Verification Metrics

| Metric | Definition | Source |
| --- | --- | --- |
| Induction lag p95 | `DeliveryWaveCapacityChanged.time` − `LoadArrived.arrivedAt`, per package | outbox + inbox timestamps |
| Earliest-wave hit rate | share of inducted packages placed in the earliest wave whose `inductCutoffAt` they arrived before | `InboundPackagesView` vs induction |
| Uninducted packages | packages in `InboundPackagesView` with no wave after their arrival | `InboundPackagesView` |
| Wave fill | `assignedStops / stopCapacity` at `CloseInduction` | `DeliveryWave` |
| Route utilisation | `stopCount / van capacity` per `RoutePlanned` | `Route`, `DeliveryServicePartner` |
| First-attempt success | share of tracking numbers whose first `DeliveryAttempted` has `outcome = DELIVERED` | `DeliveryAttempted` |
| Return-to-sender rate | share of tracking numbers with three `FAILED` attempts | `DeliveryAttempted` |
| Rejected commands | count of `ErrWaveFull`, `ErrRouteOverCapacity`, `ErrAlreadyDelivered` per day | problem responses |
| Outbox lag p95 | outbox `published_at` − `created_at` | `outbox_events` |

## Open Questions

- **Who triggers `CompleteWave`, `CancelWave` and `CompleteRoute`?**
  (resolved) `CancelWave` is the station planner's `POST /waves/{waveId}/cancellations`.
  `CompleteWave` and `CompleteRoute` have no caller: a route completes after
  the attempt that records its last package (ADR 0002 A16) and a wave completes
  with its last route, or at once when dispatched with no route (A9).
- **Who calls `POST /partners` and `GET /waves`?** The routes are in `rest`
  but no `inbound` row names a caller. `CloseInduction` has a route but is
  missing from the planner's `inbound` row.
- **How does a package map to stops? (resolved, G11).** Wave capacity and van
  capacity are counted in stops, and induction is per package. Packages are
  grouped into stops by the `stopKey` of `LabelIssued`, an opaque keyed hash of
  the normalized address, so this context never receives an address
  ([ADR 0006](/network/adr/0006-pii-confinement)). A package for a stop already in the
  wave takes no capacity. How the driver learns the address is not decided: no
  address route is built.
- **What happens when no wave is eligible?** If every wave is full or closed,
  `InductPackage` fails with `ErrWaveFull` or `ErrInductionClosed`. No
  event tells `delivery-promise` that the witness wave was missed. Today
  only `shipping-and-tracking`'s `ExceptionOnSilence` would surface it later.
- **Does `delivery-promise` learn that a wave was cancelled?** Yes:
  `DeliveryWaveCancelled` goes to the integration stream and `delivery-promise`
  and `order-sourcing` consume it (ADR 0002 A22; last-mile-delivery ADR 0003
  addendum).
- **Who records the third failure and the return to sender?**
  `RetryNextWave` needs a failure count per package across routes and waves.
  No aggregate holds that count, and no event carries "return to sender" to
  `shipping-and-tracking`, whose `ReturnToSender` has no trigger from this
  context.
- **What happens to packages in a cancelled wave?** (resolved, ADR 0002 A10)
  `CancelWave` is allowed only from `OPEN`. In the same transaction every
  inducted package is re-inducted onto the next eligible wave; one with no
  eligible wave is unplaced and raises `PackageInductionDeferred`.
- **Is a station still active?** `StationView` is fed by `NodeRegistered` and
  `ServiceAreaAssigned` only. `NodeSuspended` and `NodeRetired` do not
  reach this context, so a wave can be scheduled at a suspended station.

## Offers and holds (unreleased)

| Direction | Message | Collaborator |
| --- | --- | --- |
| Inbound command | `OfferRoute` | station planner |
| Inbound command | `AcceptOffer`, `DeclineOffer` | partner driver app |
| Inbound event | `DeliveryChangeRequested` | `customer-ordering` |
| Outbound event | `RouteOffered`, `RouteOfferAccepted`, `RouteOfferDeclined`, `RouteOfferExpired`, `RouteUncovered` | none yet |
| Outbound event | `DeliveryHoldAccepted` | `customer-ordering`, `shipping-and-tracking` |
| Outbound event | `DeliveryHoldRefused` | `customer-ordering` |

Deactivating a partner releases its `PLANNED` routes (`RouteReleased`, released in `v0.1.14`). `POST /routes/{routeId}/closures` closes an incomplete route with one `PackageNotAttempted` per package.
