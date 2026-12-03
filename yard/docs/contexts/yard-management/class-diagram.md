---
id: class-diagram
title: Class Diagram
sidebar_label: Class Diagram
description: "UML class diagrams of the Yard Management domain (YardVisit, Trailer, YardMove, YardCheck, YardPolicy, Occupancy, events, policies) and its hexagonal ports and adapters."
---

# Class Diagram

:::info[Built, released at v0.1.4, applied to k3s (reduced footprint); MCP and A2A built, not deployed]
Built on develop (merged 2026-11-08) in [IQVO/yard-management](https://github.com/IQVO/yard-management), released at v0.1.4 (first release v0.1.0 on 2026-11-09; applied to the k3s cluster on 2026-11-10 at v0.1.2 in a reduced footprint, and the image pinned to the v0.1.4 commit `44d605e` in warehouse-infra since 2026-11-18, checked 2026-12-02): yard-management switches on its API and relay (at the check the relay was 1/1 and the API 0/1 Pending on the NotReady agent node `k3s-agent2`); dock-scheduling runs its API only (it relays inline). The MCP server (25 tools on `develop` `3bcfc22`, 21 in v0.1.4) is registered in warehouse-infra but switched off until the cluster has room; the A2A agent (two skills) is built on develop (2026-12-02), not released and not deployed (the chart carries it off by default and warehouse-infra has no `a2a` block); the analytics projectors, report services and sweeps are registered but switched off, so the KPI reports of ADR 0011 are released, not yet served. The page still derives from [`yard/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/yard/model/model.yaml); where the as-built service differs, the model and this page say so (see the as-built notes).
:::

UML class diagrams of the `internal/domain/**` packages of the built service (`yardvisit`,
`trailer`, `yardmove`, `yardcheck`, `yardpolicy`, and `shared`), then the hexagonal ports and
adapters in the Go layout the fleet uses. Type and field names come from
`model.yaml`, whose Go identifiers were reconciled with the code (the aggregate roots are `yardvisit.Visit`,
`trailer.Trailer`, `yardmove.Move`, `yardcheck.Check`, `yardpolicy.Policy`); method names are the model's commands.
The drawings are not generated from the code, so a method or field may differ in detail. Fields are shown `-`
(unexported), methods `+`.

## 1. Trailer aggregate and the Occupancy service

```mermaid
classDiagram
    direction LR
    class Trailer {
        <<AggregateRoot>>
        -trailerId string
        -siteId string
        -kind TrailerKind
        -unit UnitNumber
        -state TrailerState
        -loadState LoadState
        -contents Contents
        -seal Seal
        -hold Hold
        -location Location
        -doorWork DoorWork
        -arrivedAt time
        -version int
        +RecordArrival(unit, kind, contents)$ Trailer
        +StartMoving() error
        +ArriveAt(location, facts, occupancy) error
        +StartDoorWork(at) error
        +CompleteDoorWork(at, loadState) error
        +RecordSeal(seal) error
        +BreakSeal() error
        +PlaceHold(reason) error
        +ReleaseHold() error
        +RecordLoadState(state) error
        +Depart(at) error
    }
    class TrailerState {
        <<Enumeration>>
        PARKED
        IN_MOVE
        DOCKED
        DEPARTED
    }
    class TrailerKind {
        <<Enumeration>>
        DRY_VAN
        REEFER
        FLATBED
        CONTAINER
    }
    class LoadState {
        <<Enumeration>>
        EMPTY
        LOADED
        PARTIAL
    }
    class DoorWork {
        <<Enumeration>>
        WAITING
        IN_PROGRESS
        DONE
    }
    class UnitNumber {
        <<ValueObject>>
        carrierScac string
        number string
    }
    class Contents {
        <<ValueObject>>
        asnNumbers string[]
        outboundRef string
    }
    class Seal {
        <<ValueObject>>
        number string
        state SealState
    }
    class Hold {
        <<ValueObject>>
        reason HoldReason
    }
    class Location {
        <<ValueObject>>
        kind SPOT or DOOR
        code string
    }
    class Occupancy {
        <<DomainService>>
        +CheckFree(siteId, location) error
    }
    Trailer --> TrailerState
    Trailer --> TrailerKind
    Trailer --> LoadState
    Trailer --> DoorWork
    Trailer *-- UnitNumber
    Trailer *-- Contents
    Trailer *-- Seal
    Trailer *-- Hold
    Trailer *-- Location
    Trailer ..> Occupancy : uses at ArriveAt
```

Derived from: `model.yaml → contexts[yard-management].aggregates[Trailer]`
(`value_objects`, `states`, `commands`, `invariants`), `.publishes[TrailerDeparted].data`.

Omitted: the error variables (see
[Aggregate Design Canvas](/yard/contexts/yard-management/aggregate-design-canvas)),
`HoldReason` (`DAMAGED`, `SEAL_BROKEN`, `NOT_FOUND`, `QUALITY`, `SECURITY`) and
`SealState` (`INTACT`, `BROKEN`, `NONE`) enumerations, read accessors. `ArriveAt`
receives the facts it cannot know alone (closure, door flow, active slot) from the use
case; `Occupancy.CheckFree` runs under a per-location advisory lock, with a partial
unique index as backstop. `RecordArrival` is drawn as a constructor; it creates the trailer `IN_MOVE`
together with its first move (decision Y-1).

## 2. YardVisit and YardMove aggregates

```mermaid
classDiagram
    direction LR
    class YardVisit {
        <<AggregateRoot>>
        -visitId string
        -siteId string
        -carrier Carrier
        -plate TractorPlate
        -driverRef DriverRef
        -purpose Purpose
        -appointment AppointmentRef
        -trailersIn TrailerRef[]
        -trailersOut TrailerRef[]
        -state VisitState
        -version int
        +CheckInVisit(carrier, plate, purpose, policy)$ YardVisit
        +RejectAtGate(carrier, reason)$ YardVisit
        +CheckOutVisit(trailersOut, released) error
    }
    class VisitState {
        <<Enumeration>>
        CHECKED_IN
        CHECKED_OUT
        REJECTED
    }
    class Purpose {
        <<Enumeration>>
        DROP
        LIVE_UNLOAD
        LIVE_LOAD
        PICKUP
        BOBTAIL
    }
    class YardMove {
        <<AggregateRoot>>
        -moveId string
        -siteId string
        -trailerId string
        -performer Performer
        -from Location
        -to Location
        -priority Priority
        -reason Reason
        -lease Lease
        -state MoveState
        -version int
        +RequestMove(trailer, to, reason, priority)$ YardMove
        +VisitingDriverMove(trailer, to, reason)$ YardMove
        +ClaimNextMove(hostlerRef, leaseSeconds, now) error
        +CompleteMove(by, actual, reason, now) error
        +CancelMove(reason) error
        +ExpireLease(now) error
    }
    class MoveState {
        <<Enumeration>>
        REQUESTED
        CLAIMED
        COMPLETED
        CANCELLED
    }
    class Performer {
        <<Enumeration>>
        HOSTLER
        VISITING_DRIVER
    }
    class Reason {
        <<Enumeration>>
        TO_DOOR
        FROM_DOOR
        RELOCATE
        TO_HOLDING
    }
    class Priority {
        <<ValueObject>>
        band int
        dueBy time
    }
    class Lease {
        <<ValueObject>>
        hostlerRef string
        expiresAt time
    }
    YardVisit --> VisitState
    YardVisit --> Purpose
    YardMove --> MoveState
    YardMove --> Performer
    YardMove --> Reason
    YardMove *-- Priority
    YardMove *-- Lease
```

Derived from: `model.yaml → contexts[yard-management].aggregates[YardVisit, YardMove]`
(`value_objects`, `states`, `commands`), `.publishes[YardMoveCompleted].data`.

Omitted: `Carrier{name, scac?}`, `TractorPlate`, `DriverRef`, `AppointmentRef`,
`RejectionReason` and `TrailerRef` (the shape of `TrailersIn[]` and `TrailersOut[]` is
given in the OpenAPI of the service: `checkInVisit` and `checkOutVisit`); the error variables.
`VisitingDriverMove` is drawn as a constructor named after the policy; the move is created `CLAIMED` with no lease and
the dock operator or gate clerk completes it (decisions Y-1, Y-3). `ClaimNextMove` is a method of the aggregate and its
selection is the repository's claim query: lowest band, then earliest `due_by`, then request time (decision Y-11). `released` is the fact
the use case computes from the trailers and moves.

## 3. YardCheck and YardPolicy aggregates

```mermaid
classDiagram
    direction LR
    class YardCheck {
        <<AggregateRoot>>
        -yardCheckId string
        -siteId string
        -observations Observation[]
        -discrepancies Discrepancy[]
        -state CheckState
        -version int
        +OpenYardCheck(siteId)$ YardCheck
        +RecordObservation(locationCode, unitNumber) error
        +CloseYardCheck(expected) error
    }
    class CheckState {
        <<Enumeration>>
        OPEN
        CLOSED
    }
    class Observation {
        <<ValueObject>>
        locationCode string
        unitNumber string
    }
    class Discrepancy {
        <<ValueObject>>
        kind MISSING, UNEXPECTED, WRONG_LOCATION
        locationCode string
        trailerId string
        unitNumber string
    }
    class YardPolicy {
        <<AggregateRoot>>
        -siteId string
        -requireAppointment bool
        -holdingSpotCodes string[]
        -parkingZoneIds string[]
        -dwellThresholds map
        -leaseSeconds int
        -sealAction SealMismatchAction
        -freeTimeMinutes int
        -version int
        +DeclareYardPolicy(settings) error
    }
    class SealMismatchAction {
        <<Enumeration>>
        FLAG
        REJECT
    }
    YardCheck --> CheckState
    YardCheck *-- Observation
    YardCheck *-- Discrepancy
    YardPolicy --> SealMismatchAction
```

Derived from: `model.yaml → contexts[yard-management].aggregates[YardCheck, YardPolicy]`.

Omitted: `ErrYardCheckOpen`, `ErrLocationAlreadyObserved`, `ErrUnknownLocation`,
`ErrValidation`. `expected` in `CloseYardCheck` is the places the model holds for the
observed locations, passed in by the use case (the discrepancy rules are decision Y-11). A site with
no declared `YardPolicy` answers the defaults (`require_appointment` false, `seal_mismatch_action` `FLAG`,
`lease_seconds` 300).

### Repositories

```mermaid
classDiagram
    direction LR
    class VisitRepository {
        <<Repository>>
        +Get(visitId) YardVisit
        +Save(visit, events) error
        +FindOpenByPlate(siteId, plate) YardVisit
    }
    class TrailerRepository {
        <<Repository>>
        +Get(trailerId) Trailer
        +Save(trailer, events) error
        +FindOnSite(siteId, unit) Trailer
        +ListOnSite(siteId) Trailer[]
    }
    class MoveRepository {
        <<Repository>>
        +Get(moveId) YardMove
        +Save(move, events) error
        +ClaimableFor(siteId) YardMove
        +OpenForTrailer(trailerId) YardMove
        +ExpiredLeases(now) YardMove[]
    }
    class YardCheckRepository {
        <<Repository>>
        +Get(yardCheckId) YardCheck
        +Save(check, events) error
        +FindOpen(siteId) YardCheck
    }
    class YardPolicyRepository {
        <<Repository>>
        +Get(siteId) YardPolicy
        +Save(policy) error
    }
```

One repository per aggregate root (the ports of the next view). `ClaimableFor` backs
`ClaimNextMove` (the order is decision Y-11); `OpenForTrailer` and `FindOpenByPlate`
back `ErrTrailerHasOpenMove` and `ErrVisitAlreadyOpen`.

## 4. Events and policies

Visit and trailer events:

```mermaid
classDiagram
    direction LR
    class VisitCheckedIn {
        <<DomainEvent>>
        visit_id, site_id, carrier
        carrier_scac, purpose
        appointment_id, trailers
        arrived_at, version
    }
    class VisitRejected {
        <<DomainEvent>>
        visit_id, site_id
        carrier_scac, appointment_id
        reason, rejected_at
    }
    class TrailerDocked {
        <<DomainEvent>>
        trailer_id, site_id, door_code
        appointment_id, asn_numbers
        visit_id, docked_at, version
    }
    class TrailerUndocked {
        <<DomainEvent>>
        trailer_id, site_id, door_code
        appointment_id, undocked_at
        version
    }
    class SealExceptionRaised {
        <<DomainEvent>>
        trailer_id, site_id
        appointment_id
        expected_seal_number
        found_seal_number, raised_at
    }
    class TrailerDwellExceeded {
        <<DomainEvent>>
        trailer_id, site_id, kind
        dwell_minutes
        threshold_minutes
        location_code
    }
    class DirectOnCheckIn {
        <<Policy>>
        +OnCheckIn()
    }
    class SealCheckAtGate {
        <<Policy>>
        +OnSealRecorded()
    }
    class DwellSweep {
        <<Policy>>
        +OnSweep()
    }
    DirectOnCheckIn ..> VisitCheckedIn : via CheckInVisit
    SealCheckAtGate ..> SealExceptionRaised : via Trailer
    SealCheckAtGate ..> VisitRejected : REJECT
    DwellSweep ..> TrailerDwellExceeded : via Trailer
```

Move, door-work and check events:

```mermaid
classDiagram
    direction LR
    class YardMoveRequested {
        <<DomainEvent>>
        move_id, site_id, trailer_id
        performer, from_location
        to_location, reason
        due_by, version
    }
    class YardMoveClaimed {
        <<DomainEvent>>
        move_id, site_id
        hostler_ref, claimed_at
        version
    }
    class YardMoveCompleted {
        <<DomainEvent>>
        move_id, site_id, trailer_id
        performer, hostler_ref
        from_location, actual_location
        completed_at, duration_seconds
        version
    }
    class DoorWorkCompleted {
        <<DomainEvent>>
        trailer_id, site_id, door_code
        appointment_id, completed_at
        load_state, version
    }
    class YardCheckClosed {
        <<DomainEvent>>
        yard_check_id, site_id
        closed_at, discrepancies
    }
    class CallToDoor {
        <<Policy>>
        +OnTrailerUndocked()
    }
    class ClearDoorAfterWork {
        <<Policy>>
        +OnDoorWorkCompleted()
    }
    class AutoCompleteUnload {
        <<Policy>>
        +OnReceiptClosed()
    }
    class YardMoveCancelled {
        <<DomainEvent>>
        move_id, site_id
        reason, version
    }
    class NoShowFreesHolding {
        <<Policy>>
        +OnNoShowOrCancelled()
    }
    CallToDoor ..> YardMoveRequested : via RequestMove
    ClearDoorAfterWork ..> YardMoveRequested : via RequestMove
    AutoCompleteUnload ..> DoorWorkCompleted : via CompleteDoorWork
    NoShowFreesHolding ..> YardMoveCancelled : via CancelMove
```

Derived from: `model.yaml → contexts[yard-management].publishes`, `.policies`.

Omitted: the CloudEvents envelope (see
[Domain Events](/yard/contexts/yard-management/domain-events)); the events not drawn
(`VisitCheckedOut`, `TrailerParked`, `DoorWorkStarted`, `TrailerDeparted`, `TrailerHeld`,
`TrailerHoldReleased`, `YardMoveLeaseExpired`) are raised directly by their commands, not by a policy, and carry
the fields listed there; the policies `VisitingDriverMove` and `LeaseExpirySweep` (the
sweep returns expired moves to `REQUESTED` and raises `YardMoveLeaseExpired`, decision Y-10). The seven
read models (`LocationView`, `AppointmentView`, `DoorClosureView`, `AsnContentView`,
`ReceiptAtDoorView`, `YardBoardView`, `YardKpiReport`) are projections, shown in the
ports view below.

## 5. Hexagonal ports and adapters

Inbound side: adapters, use cases and domain packages.

```mermaid
flowchart LR
    subgraph IN["adapters/inbound"]
        HTTP["http<br/>and cron sweeps"]
        MCP["mcp<br/>cmd/mcp, 25 tools"]
        A2A["a2a<br/>cmd/a2a, 2 skills"]
        KAF["kafka"]
    end
    subgraph APP["application/usecases"]
        UC1["Visit<br/>CheckIn, Reject,<br/>CheckOut"]
        UC2["Trailer<br/>door work, seal,<br/>hold, dwell sweep"]
        UC3["Move<br/>Request, ClaimNext,<br/>Complete, Cancel,<br/>ExpireLease"]
        UC4["YardCheck,<br/>YardPolicy"]
    end
    subgraph DOM["domain"]
        D1["yardvisit"]
        D2["trailer<br/>with Occupancy"]
        D3["yardmove"]
        D4["yardcheck<br/>yardpolicy"]
    end
    HTTP --> UC1
    HTTP --> UC2
    HTTP --> UC3
    HTTP --> UC4
    MCP --> UC2
    MCP --> UC3
    MCP --> UC4
    A2A --> UC3
    KAF --> UC2
    KAF --> UC3
    UC1 --> D1
    UC2 --> D2
    UC3 --> D3
    UC4 --> D4
```

Outbound side: the ports every use case calls and their adapters.

```mermaid
flowchart LR
    APP["use cases<br/>and projectors"]
    subgraph PORTS["application/ports"]
        P1["Visit, Trailer, Move,<br/>Check, Policy<br/>repositories"]
        P2["Locations, Appointments,<br/>Closures, Asns, Receipts<br/>and their feeds"]
        P3["EventPublisher<br/>outbox"]
        P4["ProcessedEvents, UnitOfWork,<br/>Clock, IDGen, LocationLock,<br/>IdempotencyStore"]
    end
    subgraph OUT["adapters/outbound"]
        PG["postgres"]
        KP["kafka relay"]
    end
    APP -.-> P1
    APP -.-> P2
    APP -.-> P3
    APP -.-> P4
    P1 --- PG
    P2 --- PG
    P3 --- PG
    P4 --- PG
    PG --> KP
```

Derived from: `model.yaml → contexts[yard-management].inbound`, `.consumes`,
`.read_models`, `.policies`, `conventions.integration_rules` (own database,
transactional outbox, idempotent consumers, Postgres and Kafka only).

All paths are under `internal/` (`internal/adapters/inbound/{http,kafka,mcp,a2a}`,
`internal/application/usecases`, `internal/domain`, `internal/application/ports`,
`internal/adapters/outbound/{postgres,kafka,analyticsstore,memory,system}`). The service has six binaries under
`cmd/` on `develop` (`api`, `mcp`, `a2a`, `relay`, `yard-projector`, `yard-reports`; v0.1.4 ships five, without
`a2a`); `http` is the `api` binary, `mcp` serves the 25 tools of the service's MCP server (11 L1 reads, 3 L2
recommendations, 11 L3 writes; the registry golden
`internal/adapters/inbound/mcp/testdata/tool_registry.golden.json` pins the set and the authority of each, and
v0.1.4 ships 21 of them without the L2 tools) and `a2a` the two skills of the service's A2A agent (`yard_status`
L1, `request_yard_move` L3, service ADR 0020), each over the same `usecases.Yard`. The ports are named as in `ports.go`: the five
repositories, the read ports `Locations`, `Appointments`, `Closures`, `Asns` and `Receipts` with a feed each,
`LocationLock`, `EventPublisher`, `ProcessedEvents`, `IDGen`, `Clock`, `IdempotencyStore` and `UnitOfWork`. The
KPI reports read an analytics store (`analyticsstore`) fed from the analytics topic. The dashed arrows mean every use case
calls ports only: the repository of its aggregate, the event publisher (outbox), the
inbox, the unit of work and, for occupancy, the per-location lock. `http` drives the gate,
hostler, dock operator and supervisor commands and the two sweeps (a CronJob calls
`POST /dwell-sweeps` and `POST /move-lease-sweeps`, so there is no `scheduler` adapter),
`kafka` drives the event policies (`CallToDoor`, `AutoCompleteUnload`,
`NoShowFreesHolding`), which call the trailer and move use cases, and the read-model
projectors (updates of `LocationView`, `AppointmentView` and the other views, not drawn
as a node).

Omitted: the HTTP read path (the `GET` routes read the repositories and read models
directly); the use cases of the service the model has no command for, which the `mcp`
adapter reaches: the compliance inspections of service ADR 0015 (`open_inspection`,
`record_inspection_item` and `complete_inspection` are L3 tools, `get_inspection` and
`list_trailer_inspections` L1 tools) and the four agent features of service ADR 0021
(`recommend_next_door`, `propose_pickup_plan` and `list_gate_record_gaps`, L2;
`check_time_on_site`, L1), none of which the `a2a` adapter calls; `Clock` has no adapter
package. There are no outbound HTTP clients: `sync_calls` is empty. A gate camera,
ANPR or kiosk is a further inbound adapter that issues `CheckInVisit`, not a new context.
