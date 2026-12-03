---
id: domain-message-flow
title: Domain Message Flow
sidebar_label: Domain Message Flow
description: "Yard Management scenarios as ddd-crew domain message flows: a live unload, a drop and its later door call, gate rejection and seal mismatch, a hostler move with lease expiry, a cancelled appointment, and the agent surfaces (MCP recommendations, one A2A-delegated yard move after a human approval)."
---

# Domain Message Flow

:::info[Built, released at v0.1.4, applied to k3s (reduced footprint); MCP and A2A built, not deployed]
Built on develop (merged 2026-11-08) in [IQVO/yard-management](https://github.com/IQVO/yard-management), released at v0.1.4 (first release v0.1.0 on 2026-11-09; applied to the k3s cluster on 2026-11-10 at v0.1.2 in a reduced footprint, and the image pinned to the v0.1.4 commit `44d605e` in warehouse-infra since 2026-11-18, checked 2026-12-02): yard-management switches on its API and relay (at the check the relay was 1/1 and the API 0/1 Pending on the NotReady agent node `k3s-agent2`); dock-scheduling runs its API only (it relays inline). The MCP server (25 tools on `develop` `3bcfc22`, 21 in v0.1.4) is registered in warehouse-infra but switched off until the cluster has room; the A2A agent (two skills) is built on develop (2026-12-02), not released and not deployed (the chart carries it off by default and warehouse-infra has no `a2a` block); the analytics projectors, report services and sweeps are registered but switched off, so the KPI reports of ADR 0011 are released, not yet served. The page still derives from [`yard/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/yard/model/model.yaml); where the as-built service differs, the model and this page say so (see the as-built notes).
:::

Following ddd-crew [Domain Message Flow Modelling](https://github.com/ddd-crew/domain-message-flow-modelling).
Participants are contexts and actors. Every arrow is a message from `model.yaml`,
prefixed `cmd:`, `qry:` or `evt:`. Events are written `entity.EventName`; the full
type is `com.warehouse.wms.<producer>.<entity>.<EventName>` (see
[Domain Events](/yard/contexts/yard-management/domain-events)). Route parameters are
written without braces. Events on the analytics topic only
(`warehouse.yard-management.analytics`) are not drawn as arrows. The yard-wide flows
are on [Strategic Design](/yard/strategic-design/).

## 1. Live unload: from booking to door release

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 104, "actorMargin": 12, "messageMargin": 26, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant DS as dock-<br/>scheduling
    actor GC as Gate clerk<br/>or kiosk
    participant YM as yard-<br/>management
    actor DO as Dock<br/>operator
    participant IR as inbound-<br/>receiving
    participant OS as outbound-<br/>shipping
    DS->>YM: evt: dockappointment.<br/>DockAppointmentBooked<br/>door, window, expected seal
    Note over YM: AppointmentView
    GC->>YM: cmd: CheckInVisit<br/>POST /visits<br/>purpose LIVE_UNLOAD
    Note over YM: DirectOnCheckIn<br/>door free, open, flow ok<br/>VISITING_DRIVER move<br/>TO_DOOR, created CLAIMED
    YM->>DS: evt: yardvisit.<br/>VisitCheckedIn<br/>appointment_id
    Note over DS: ArrivalFromGate<br/>CHECKED_IN
    DO->>YM: cmd: CompleteMove<br/>POST /moves/moveId/<br/>completions
    Note over YM: Trailer ArriveAt door<br/>Occupancy.CheckFree
    YM->>DS: evt: trailer.TrailerDocked
    YM->>OS: evt: trailer.TrailerDocked
    Note over DS: ActualDoorWins<br/>reassign only if the door differs
    DO->>YM: cmd: StartDoorWork<br/>POST /trailers/trailerId/<br/>door-work-starts
    IR->>YM: evt: receipt.ReceiptOpened<br/>appointment_id, door_code
    IR->>YM: evt: receipt.ReceiptClosed
    Note over YM: AutoCompleteUnload<br/>CompleteDoorWork<br/>load_state EMPTY
    YM->>OS: evt: trailer.DoorWorkCompleted
    GC->>YM: cmd: CheckOutVisit<br/>POST /visits/visitId/<br/>check-outs
    YM->>DS: evt: trailer.TrailerUndocked<br/>appointment_id
    YM->>OS: evt: trailer.TrailerDeparted
    Note over DS: CompleteOnDoorRelease<br/>COMPLETED
```

Derived from: `model.yaml → contexts[yard-management].inbound`, `.policies[DirectOnCheckIn,
VisitingDriverMove, AutoCompleteUnload]`, `.publishes[VisitCheckedIn, TrailerDocked,
TrailerUndocked]`, `.consumes`; `contexts[dock-scheduling].policies[ArrivalFromGate,
ActualDoorWins, CompleteOnDoorRelease]`.

Omitted: analytics events (`VisitCheckedOut`, `DoorWorkStarted`, `YardMove*`); the `receipt` work itself
(`inbound-receiving`'s). `TrailerDocked`, `DoorWorkCompleted` and `TrailerDeparted` are read by `outbound-shipping`
(merged on `develop`); `inbound-receiving` is not a consumer of `TrailerDocked` as built. `ArriveAt` raises
`TrailerDocked`, and `CheckOutVisit` calls `Depart` for the trailer, which raises `TrailerUndocked` from the
door and then `TrailerDeparted` (decisions Y-6 and Y-2: a released trailer is parked, or docked with door work
`DONE`). The gate clerk or dock operator completes the visiting driver's move (decision Y-3). The order of
`StartDoorWork` and `ReceiptOpened` is not fixed; `AutoCompleteUnload` completes door work from `WAITING` or
`IN_PROGRESS` once every ASN on the trailer has a closed receipt (decision Y-7).

## 2. Drop, then the door call and the return to a spot

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 104, "actorMargin": 12, "messageMargin": 26, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant DS as dock-<br/>scheduling
    actor GC as Gate clerk
    participant YM as yard-<br/>management
    actor HO as Hostler
    actor DO as Dock<br/>operator
    DS->>YM: evt: dockappointment.<br/>DockAppointmentBooked
    GC->>YM: cmd: CheckInVisit<br/>purpose DROP, appointment
    Note over YM: DirectOnCheckIn<br/>the door is not free<br/>move to the first free spot<br/>of the parking zones
    YM->>DS: evt: yardvisit.<br/>VisitCheckedIn
    GC->>YM: cmd: CompleteMove<br/>at the spot
    Note over YM: Trailer PARKED<br/>TrailerParked on analytics
    GC->>YM: cmd: CheckOutVisit<br/>no trailer taken out
    Note over YM: the tractor leaves<br/>the dropped trailer stays
    YM->>DS: evt: trailer.TrailerUndocked<br/>the trailer ahead leaves the door
    Note over YM: CallToDoor<br/>HOSTLER move TO_DOOR<br/>due_by window_start
    HO->>YM: cmd: ClaimNextMove<br/>POST /moves/claims
    HO->>YM: cmd: CompleteMove
    YM->>DS: evt: trailer.TrailerDocked
    DO->>YM: cmd: StartDoorWork
    DO->>YM: cmd: CompleteDoorWork<br/>POST /trailers/trailerId/<br/>door-work-completions
    Note over YM: ClearDoorAfterWork<br/>DROP trailer: HOSTLER move<br/>FROM_DOOR to a free spot
    HO->>YM: cmd: ClaimNextMove
    YM->>DS: evt: trailer.TrailerUndocked<br/>appointment_id
    Note over DS: CompleteOnDoorRelease<br/>COMPLETED
    HO->>YM: cmd: CompleteMove<br/>to the spot
```

Derived from: `model.yaml → contexts[yard-management].policies[DirectOnCheckIn, CallToDoor,
ClearDoorAfterWork, VisitingDriverMove]`, `.aggregates[Trailer, YardMove, YardVisit]`,
`.publishes`; `contexts[dock-scheduling].policies[CompleteOnDoorRelease]`.

Omitted: `YardMoveRequested`, `YardMoveClaimed` and `YardMoveCompleted` (analytics only);
how `CallToDoor` chooses among several `PARKED` trailers (the next appointment of that
door by `window_start`). The appointment completes when `dock-scheduling` reads `TrailerUndocked`, and the trailer leaves the
door when the `FROM_DOOR` move is claimed (`StartMoving` from `DOCKED`; decision Y-6). A move to a plain
parking spot has the reason `TO_SPOT` (decision Y-4). A drop's trailer carries its `appointment_id`, set at
arrival (decision X3).

## 3. Gate rejection: an appointment is required

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 104, "actorMargin": 12, "messageMargin": 26, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor GC as Gate clerk<br/>or kiosk
    participant YM as yard-<br/>management
    participant EM as exception-<br/>management
    participant DS as dock-<br/>scheduling
    GC->>YM: cmd: CheckInVisit<br/>POST /visits<br/>no BOOKED appointment
    Note over YM: YardPolicy<br/>require_appointment is true
    YM-->>GC: reply: problem<br/>ErrAppointmentRequired
    GC->>YM: cmd: RejectAtGate<br/>POST /visit-rejections<br/>reason APPOINTMENT_REQUIRED
    Note over YM: YardVisit REJECTED
    YM->>EM: evt: yardvisit.<br/>VisitRejected
    Note over EM: opens a problem case
    Note over DS: not told<br/>the model names no consumer
```

Derived from: `model.yaml → contexts[yard-management].aggregates[YardVisit]`
(`invariants`, `commands`), `.publishes[VisitRejected]`, `.reasons[RejectionReason]`,
`.business_decisions`; `fleet_changes[exception-management]`.

Omitted: the other reasons (`UNKNOWN_APPOINTMENT`, `TRAILER_ALREADY_ON_SITE`,
`SITE_REQUEST`). A refused `CheckInVisit` (`ErrAppointmentRequired`) creates nothing, and `RejectAtGate` records a
`REJECTED` visit; the two-step flow shown is decision Y-5. `dock-scheduling` consumes `VisitRejected` and
cancels a `BOOKED` appointment with the reason `TURNED_AWAY` (decision X2), so it no longer waits for the no-show
sweep.

### 3b. Seal mismatch at the gate

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 104, "actorMargin": 12, "messageMargin": 26, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor GC as Gate clerk<br/>or kiosk
    participant YM as yard-<br/>management
    participant EM as exception-<br/>management
    participant DS as dock-<br/>scheduling
    GC->>YM: cmd: CheckInVisit<br/>seal differs from the<br/>expected_seal_number
    Note over YM: SealCheckAtGate
    YM->>EM: evt: trailer.<br/>SealExceptionRaised<br/>expected, found
    alt seal_mismatch_action FLAG
        YM->>DS: evt: yardvisit.<br/>VisitCheckedIn
        Note over YM: the visit goes on<br/>exception raised only
    else seal_mismatch_action REJECT
        YM->>EM: evt: yardvisit.<br/>VisitRejected<br/>reason SEAL_MISMATCH
    end
```

Derived from: `model.yaml → contexts[yard-management].policies[SealCheckAtGate]`,
`.aggregates[YardPolicy]` (`seal_mismatch_action`), `.reasons[RejectionReason]`,
`.publishes[SealExceptionRaised, VisitRejected]`.

Omitted: the other `Trailer` and `YardVisit` events of a normal check-in. The
seal number is recorded at the gate on the trailer entry of the check-in (a missing seal raises nothing) and
`RecordSeal` is the supervisor route; when the visit is then rejected (`REJECT` policy) the
`SealExceptionRaised` has a null `trailer_id` (decisions Y-5, Y-13; assumptions A9 and A10).

## 4. A hostler claims a move, the lease expires, another hostler completes it

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 104, "actorMargin": 12, "messageMargin": 26, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor SU as Yard<br/>supervisor
    actor H1 as Hostler A
    actor H2 as Hostler B
    participant YM as yard-<br/>management
    participant CR as Scheduler<br/>cron
    SU->>YM: cmd: RequestMove<br/>POST /moves<br/>destination reserved
    H1->>YM: cmd: ClaimNextMove<br/>POST /moves/claims
    Note over YM: REQUESTED to CLAIMED<br/>lease of lease_seconds<br/>Trailer StartMoving
    CR->>YM: cmd: ExpireLease<br/>POST /move-lease-sweeps
    Note over YM: CLAIMED to REQUESTED<br/>no event raised<br/>trailer stays IN_MOVE
    H2->>YM: cmd: ClaimNextMove<br/>POST /moves/claims
    H1->>YM: cmd: CompleteMove<br/>late, lease lost
    YM-->>H1: reply: problem<br/>ErrNotLeaseHolder
    H2->>YM: cmd: CompleteMove<br/>POST /moves/moveId/<br/>completions
    Note over YM: Trailer ArriveAt<br/>Occupancy.CheckFree
    YM-->>H2: ok, move COMPLETED
```

Derived from: `model.yaml → contexts[yard-management].aggregates[YardMove]`
(`transitions`, `invariants`), `.policies[LeaseExpirySweep]`, `.inbound`, `.rest`.

Omitted: the analytics events `YardMoveRequested`, `YardMoveClaimed`,
`YardMoveLeaseExpired` and `YardMoveCompleted`; the result when nobody re-claims the move (a late `CompleteMove`
from `REQUESTED` is `ErrIllegalTransition`); `ErrHostlerBusy` when a hostler already
holds a `CLAIMED` move. The expiry returns the move to `REQUESTED` and `ReturnToOrigin` puts the trailer back where
`StartMoving` found it, in the same unit of work (decision Y-1); the expiry raises `YardMoveLeaseExpired`
(decision Y-10). There is no lease renewal.

## 5. An appointment is cancelled while a door call is open

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 104, "actorMargin": 12, "messageMargin": 26, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant DS as dock-<br/>scheduling
    participant YM as yard-<br/>management
    DS->>YM: evt: dockappointment.<br/>DockAppointmentCancelled<br/>or DockAppointmentNoShow
    Note over YM: AppointmentView updated
    alt an open TO_DOOR move exists for it
        Note over YM: NoShowFreesHolding<br/>CancelMove
        alt the move is REQUESTED
            Note over YM: CANCELLED<br/>nothing else changes
        else the move is CLAIMED
            Note over YM: CANCELLED<br/>trailer left IN_MOVE
        end
    else no open move
        Note over YM: view update only
    end
```

Derived from: `model.yaml → contexts[yard-management].policies[NoShowFreesHolding]`,
`.consumes[dock-scheduling]`, `.aggregates[YardMove].transitions`.

Omitted: what the policy does for a `DockAppointmentRescheduled` to another door. The move is found
through the `appointment_id` that `YardMove` carries (decision X3, `YardMoveRequested` has the field). Cancelling
a `CLAIMED` hostler move runs `ReturnToOrigin` in the same unit of work, so the trailer goes back where it was
(decision Y-1); when that origin has been taken meanwhile the trailer stays `IN_MOVE` and the move
`REQUESTED` for the supervisor to re-plan (assumption A16). A `CHECKED_IN` appointment cancelled with the
trailer on site is settled by decision Y-14.

## 6. Agent reads and one delegated yard move

As built on `develop` (read 2026-12-02; yard-management ADR 0020 and 0021).
Unlike the five flows above these messages are not rows of the model: they are
the agent surfaces of the service. The two recommendations change nothing; the
one write an agent reaches on this context is `request_yard_move`, delegated over
A2A after a human approval held by the caller. The hostler still claims and
completes the move from the floor client. Neither surface is deployed today
(`mcp.enabled: false`, no `a2a` block), and `warehouse-ops-agent` calls neither
skill on `develop` (its ADR 0035 keeps the yard to reads).

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 104, "actorMargin": 12, "messageMargin": 26, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor SU as Yard<br/>supervisor
    participant AGT as delegating<br/>agent
    participant YM as yard-<br/>management
    SU->>YM: qry: MCP recommend_next_door<br/>siteId (L2)
    YM-->>SU: waiting trailers ranked for the<br/>next free door, a reason per row
    SU->>YM: qry: MCP propose_pickup_plan<br/>appointment or trailer,<br/>pickup time (L2)
    YM-->>SU: the steps timed backward<br/>from the pickup, escalate flag
    Note over SU: nothing changed, a person<br/>approves one move
    AGT->>YM: qry: A2A yard_status siteId (L1)
    YM-->>AGT: every trailer, spot and door,<br/>open moves, exceptions<br/>ranked by rule
    AGT->>YM: cmd: A2A request_yard_move trailerId, to,<br/>idempotencyKey, proposalId,<br/>approvedBy, agentId (L3)
    Note over YM: RequestMove under the idempotency guard,<br/>destination validated and reserved,<br/>ErrTrailerHasOpenMove or<br/>ErrDestinationReserved refused
    alt refused
        YM-->>AGT: problem 409 trailer-has-open-move,<br/>destination-reserved, trailer-on-hold
    else accepted
        Note over YM: YardMoveRequested to the analytics topic,<br/>data stamped initiated_by via a2a,<br/>proposal_id, approved_by, agent_id
        YM-->>AGT: move REQUESTED, HOSTLER
        Note over YM: a hostler claims it from the floor client<br/>(POST /moves/claims), never through an agent
    end
```

Source: yard-management `docs/adr/0020-a2a-inbound-adapter.md` and
`0021-agent-features-next-door-pickup-plan-gaps-time-on-site.md`,
`internal/adapters/inbound/a2a/skills.go` and
`internal/adapters/inbound/a2a/testdata/agent_card.golden.json`,
`internal/adapters/inbound/mcp/tools_agent.go` (`3bcfc22`).

Omitted: the Agent Card fetch (`/.well-known/agent-card.json`), the idempotency
replay, `yard_status` by trailer or unit number, the other two ADR 0021 tools
(`list_gate_record_gaps`, `check_time_on_site`), the two hostler steps (flow 4), and
the arrow of the analytics-only `YardMoveRequested` (the page convention: a note).
The eleven L3 tools of the MCP server are supervisor actions over MCP, not drawn; see
[Use Cases](/yard/contexts/yard-management/use-cases#agent-surfaces-which-use-cases-the-mcp-tools-and-the-a2a-skills-call).
