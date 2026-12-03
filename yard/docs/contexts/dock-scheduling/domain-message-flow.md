---
id: domain-message-flow
title: Domain Message Flow
sidebar_label: Domain Message Flow
description: "Dock Scheduling as ddd-crew domain message flows: booking, arrival to completion, late ETA and no-show, closure with ASN cancellation, and the agent surfaces (MCP reads, one A2A-delegated reschedule after a human approval)."
---

# Domain Message Flow

:::info[Built, released at v0.1.3, applied to k3s (reduced footprint); MCP and A2A built, not deployed]
Built on develop (merged 2026-11-08) in [IQVO/dock-scheduling](https://github.com/IQVO/dock-scheduling), released at v0.1.3 (first release v0.1.0 on 2026-11-09; applied to the k3s cluster on 2026-11-10 at v0.1.2 in a reduced footprint, and the image pinned to the v0.1.3 commit `a1a029c` in warehouse-infra since 2026-11-16, checked 2026-12-02): dock-scheduling runs its API only (it relays inline); yard-management runs its API and relay. The MCP server (18 tools on `develop` `096db0a`, 14 in v0.1.3) is registered in warehouse-infra but switched off until the cluster has room; the A2A agent (two skills) is built on develop (2026-12-02), not released and not deployed (the chart carries it off by default and warehouse-infra has no `a2a` block); the analytics projectors, report services and sweeps are registered but switched off, so the KPI reports of yard-management ADR 0011 are released, not yet served. The page still derives from [`yard/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/yard/model/model.yaml); where the as-built service differs, the model and this page say so (see the as-built notes).
:::

Following ddd-crew [Domain Message Flow Modelling](https://github.com/ddd-crew/domain-message-flow-modelling).
Participants are contexts and actors. Every arrow is a message from
`model.yaml`, prefixed `cmd:`, `qry:` or `evt:`. Events are written
`entity.EventName`; the full type is
`com.warehouse.wms.<producer>.<entity>.<EventName>` (see
[Domain Events](/yard/contexts/dock-scheduling/domain-events)). Route
parameters are written without braces. Events marked `analytics only` go to
`warehouse.dock-scheduling.analytics` and have no named consumer; the
diagrams show them as notes.

## 1. Booking, rescheduling and cancelling

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor CS as Carrier<br/>scheduler
    participant DS as dock-<br/>scheduling
    participant YM as yard-<br/>management
    participant WP as warehouse-<br/>planning
    participant IR as inbound-<br/>receiving
    participant OS as outbound-<br/>shipping
    CS->>DS: cmd: BookAppointment<br/>POST /appointments
    Note over DS: DoorView, DockCalendar,<br/>AsnView or CutoffView,<br/>DoorSchedule.CheckNoOverlap
    alt a rule refuses the booking
        DS-->>CS: cmd: reply problem+json<br/>ErrDoorDoubleBooked,<br/>ErrDoorUnavailable,<br/>ErrUnknownAsn
    else booked
        DS->>YM: evt: dockappointment.<br/>DockAppointmentBooked
        DS->>WP: evt: dockappointment.<br/>DockAppointmentBooked
        DS->>IR: evt: dockappointment.<br/>DockAppointmentBooked
        DS->>OS: evt: dockappointment.<br/>DockAppointmentBooked
    end
    CS->>DS: cmd: RescheduleAppointment<br/>POST /appointments/<br/>appointmentId/reschedules
    DS->>YM: evt: dockappointment.<br/>DockAppointmentRescheduled
    DS->>WP: evt: dockappointment.<br/>DockAppointmentRescheduled
    DS->>IR: evt: dockappointment.<br/>DockAppointmentRescheduled
    CS->>DS: cmd: CancelAppointment<br/>POST /appointments/<br/>appointmentId/cancellations
    DS->>YM: evt: dockappointment.<br/>DockAppointmentCancelled
    DS->>WP: evt: dockappointment.<br/>DockAppointmentCancelled
    DS->>IR: evt: dockappointment.<br/>DockAppointmentCancelled
```

Derived from: `model.yaml → contexts[dock-scheduling].inbound`,
`.aggregates[DockAppointment].invariants`, `.publishes[*].consumers`.

Omitted: the three branches are shown in sequence for width; a real carrier
reschedules or cancels one appointment, not all three in a row. A reschedule
is allowed only from `BOOKED`, a cancel from `BOOKED` or `CHECKED_IN`
(otherwise `ErrIllegalTransition`, 409). `inbound-receiving` also consumes
`DockAppointmentRescheduled` as built (its appointments copy, ADR 0019); `outbound-shipping`
reads `DockAppointmentBooked`. A dock planner may also reschedule and cancel. The `Err...` to
HTTP status mapping is decision D-10: 409 for conflicts, 422 for value rules.

## 2. From the gate to the released door

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant YM as yard-<br/>management
    participant DS as dock-<br/>scheduling
    participant IR as inbound-<br/>receiving
    YM->>DS: evt: yardvisit.VisitCheckedIn<br/>appointment_id, arrived_at
    Note over DS: ArrivalFromGate<br/>RecordArrival with<br/>arrival_status<br/>BOOKED to CHECKED_IN
    Note over DS: DockAppointmentCheckedIn<br/>to the analytics topic
    YM->>DS: evt: trailer.TrailerDocked<br/>door_code, appointment_id
    alt door differs from the booked door
        Note over DS: ActualDoorWins<br/>ReassignDoor without the<br/>overlap refusal
        DS->>IR: evt: dockappointment.<br/>DockAppointmentDoorReassigned<br/>integration and analytics topics
        opt a later appointment now overlaps on the new door
            Note over DS: DockAppointmentAtRisk<br/>cause DOOR_REASSIGNED_OVERLAP
        end
    end
    YM->>DS: evt: trailer.TrailerUndocked<br/>appointment_id, undocked_at
    Note over DS: CompleteOnDoorRelease<br/>RecordDoorRelease<br/>CHECKED_IN to COMPLETED
    Note over DS: DockAppointmentCompleted<br/>to the analytics topic
    opt release applied to a BOOKED appointment
        Note over DS: OutOfOrderYardFacts<br/>BOOKED to COMPLETED<br/>arrival recorded as implicit
    end
```

Derived from: `model.yaml → contexts[dock-scheduling].policies[ArrivalFromGate, ActualDoorWins, CompleteOnDoorRelease, OutOfOrderYardFacts]`,
`.publishes`, `contexts[yard-management].publishes[VisitCheckedIn, TrailerDocked, TrailerUndocked]`.

Omitted: the yard's own steps between the three events (moves, door work),
which belong to `yard-management`. A yard fact for an unknown, terminal,
`CANCELLED` or `NO_SHOW` appointment is ignored and counted; a late
`VisitCheckedIn` for a `COMPLETED` appointment is ignored. One appointment covers exactly one trailer
(decision X3). A release applied to a `BOOKED` appointment completes it without a
`DockAppointmentCheckedIn`; the adherence report counts it as `ON_TIME` and the metric
`dock_scheduling_implicit_arrivals_total` counts it (decision X6).

## 3. A late ETA and a no-show

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 104, "actorMargin": 16, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor CS as Carrier<br/>scheduler
    participant CR as Scheduler<br/>cron
    participant DS as dock-<br/>scheduling
    participant YM as yard-<br/>management
    participant WP as warehouse-<br/>planning
    participant EM as exception-<br/>management
    CS->>DS: cmd: ReportEta<br/>POST /appointments/<br/>appointmentId/eta-reports
    opt eta_at later than window_start plus arrival tolerance
        Note over DS: EtaRisk<br/>DockAppointmentAtRisk cause<br/>LATE_ETA<br/>to the analytics topic<br/>nothing reschedules
    end
    CR->>DS: cmd: MarkNoShow<br/>POST /no-show-sweeps
    Note over DS: NoShowSweep<br/>BOOKED past window_end<br/>plus no-show grace
    DS->>YM: evt: dockappointment.<br/>DockAppointmentNoShow
    DS->>WP: evt: dockappointment.<br/>DockAppointmentNoShow
    DS->>EM: evt: dockappointment.<br/>DockAppointmentNoShow
    Note over YM: NoShowFreesHolding<br/>cancels the open TO_DOOR move
    Note over EM: opens a problem case
```

Derived from: `model.yaml → contexts[dock-scheduling].policies[EtaRisk, NoShowSweep]`,
`.inbound`, `.publishes[DockAppointmentNoShow]`,
`contexts[yard-management].policies[NoShowFreesHolding]`, `fleet_changes`.

Omitted: the sweep is idempotent, so a second run marks nothing new. The
routing of the case inside `exception-management` is that context's and is
not in the model beyond "open problem cases ... and `DockAppointmentNoShow`".
A carrier that missed its window books a new appointment: `NO_SHOW` is terminal (decision D-9).

## 4. A door closure and a cancelled ASN

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor DP as Dock<br/>planner
    participant IR as inbound-<br/>receiving
    participant DS as dock-<br/>scheduling
    participant YM as yard-<br/>management
    participant WP as warehouse-<br/>planning
    DP->>DS: cmd: ScheduleDoorClosure<br/>POST /sites/siteId/<br/>dock-calendar/closures
    alt closure covers an active appointment
        DS-->>DP: cmd: reply problem+json<br/>ErrClosureConflictsWithAppointments<br/>lists the appointment ids
    else accepted
        DS->>YM: evt: dockcalendar.<br/>DoorClosureScheduled
    end
    DP->>DS: cmd: LiftDoorClosure<br/>POST /sites/siteId/<br/>dock-<br/>calendar/closures/closureId/lifts
    DS->>YM: evt: dockcalendar.<br/>DoorClosureLifted
    IR->>DS: evt: ASNCancelled<br/>asn_number
    Note over DS: CancelWhenAllAsnsCancelled<br/>INBOUND BOOKED appointment<br/>with every ASN cancelled
    DS->>YM: evt: dockappointment.<br/>DockAppointmentCancelled<br/>reason ASN_CANCELLED
    DS->>WP: evt: dockappointment.<br/>DockAppointmentCancelled
    DS->>IR: evt: dockappointment.<br/>DockAppointmentCancelled
```

Derived from: `model.yaml → contexts[dock-scheduling].aggregates[DockCalendar].invariants`,
`.policies[CancelWhenAllAsnsCancelled]`, `.publishes`, `.consumes`.

Omitted: `DoorOperatingHoursDeclared` (analytics only) and
`DeclareOperatingHours`, which is refused with `ErrHoursConflictWithAppointments` when it would
leave an active appointment outside the hours (decision D-8); the phase-2 pickup policy
(`PickupFromCutoffs`), which is described on
[Domain Events](/yard/contexts/dock-scheduling/domain-events). The refusal that
lists the appointment ids is the model's only help for a planner closing a
door; `ListAppointments` takes filters (for example `atRisk`), which are in the OpenAPI contract.

## 5. A delegated reschedule: the ops agent proposes, a person approves, the A2A skill reschedules

As built on `develop` (read 2026-12-02; dock-scheduling ADR 0015 and 0016,
warehouse-ops-agent ADR 0035). Unlike the four flows above these messages are
not rows of the model: they are the agent surfaces of the service. This is the
one write an agent reaches on this context, a delegation over A2A after a human
approval, with the attribution on the raised fact; the reads before it go over
MCP. Neither surface is deployed today (`mcp.enabled: false`, no `a2a` block,
no endpoint set on the agent).

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor DP as Dock<br/>planner
    participant OPS as warehouse-<br/>ops-agent
    participant DS as dock-<br/>scheduling
    participant YM as yard-<br/>management
    participant WP as warehouse-<br/>planning
    participant IR as inbound-<br/>receiving
    OPS->>DS: qry: MCP list_at_risk_appointments,<br/>get_dock_calendar,<br/>get_door_availability (L1)
    DS-->>OPS: at-risk appointments,<br/>slot grid, free windows
    Note over OPS: policy.NextValidSlot picks one slot<br/>on the appointment's own door (L2,<br/>token-less while DOCK_SCHEDULING_A2A_URL is unset)
    DP->>OPS: cmd: POST /yard-dock/reschedule/proposals<br/>siteId, appointmentId
    OPS-->>DP: proposalId ydp-nonce,<br/>one token bound to appointment,<br/>door, window and version
    DP->>OPS: cmd: POST /yard-dock/reschedule/proposals/<br/>proposalId/approvals token, approvedBy
    OPS->>DS: cmd: A2A book_or_reschedule_appointment<br/>operation reschedule, expectedVersion,<br/>idempotencyKey reschedule-proposalId,<br/>proposalId, approvedBy, agentId (L3)
    Note over DS: RescheduleAppointment under the<br/>idempotency guard, DoorSchedule.CheckNoOverlap<br/>refuses an overlap
    alt the appointment changed since the proposal
        DS-->>OPS: problem precondition-failed
        OPS-->>DP: 409 appointment-changed
    else rescheduled
        Note over DS: outbox row stamped initiated_by<br/>via a2a, proposal_id, approved_by, agent_id
        DS-->>OPS: appointment BOOKED, new window, version
        OPS-->>DP: 200 appointment
        DS->>YM: evt: dockappointment.<br/>DockAppointmentRescheduled
        DS->>WP: evt: dockappointment.<br/>DockAppointmentRescheduled
        DS->>IR: evt: dockappointment.<br/>DockAppointmentRescheduled
    end
```

Source: dock-scheduling `docs/adr/0015-a2a-inbound-adapter.md` and
`0016-agent-planning-and-attribution.md`, `internal/adapters/inbound/a2a/server.go`,
`write.go` and `skills.go`, `internal/adapters/inbound/mcp/tools_read.go` (`096db0a`);
warehouse-ops-agent `docs/docs/adr/0035-yard-and-dock-slice.md`, `cmd/agent/yard_dock.go`,
`internal/application/usecases/reschedule_outlook.go` (`abc8472`).

Omitted: the Agent Card fetch (`/.well-known/agent-card.json`), the idempotency
replay (the same `idempotencyKey` replays the stored answer), the analytics twin of
the event, the api's relay hop (`cmd/a2a` starts no relay: the event leaves through
the outbox and the relay of `cmd/api`), and the agent's own LLM steps (the slot choice
is code, the model only words the answer). The two L2 tools of the MCP server
(`propose_reschedule_plan`, `propose_late_arrival_actions`) and their `apply_reschedule_plan`
are a planner's flow over MCP, not drawn; see
[Use Cases](/yard/contexts/dock-scheduling/use-cases#agent-surfaces-which-use-cases-the-mcp-tools-and-the-a2a-skills-call).
