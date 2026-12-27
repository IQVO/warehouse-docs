---
id: index
title: ADRs
sidebar_label: ADRs
description: "Design decisions of the yard domain (YD-0001 to YD-0005, mirrored in model.yaml) and the implementation ADRs of the dock-scheduling and yard-management services, with Status and a link to each on develop."
---

# ADRs

The design decisions of the yard domain (YD), then the implementation ADRs of the two built services. Each service ADR lives in its own repo; the tables below (dock-scheduling 19, yard-management 24) copy the Status from the ADR body (first sentence) and link the file on `develop`. ADR bodies are immutable; read them in their repo.

## Yard design decisions (YD)

| ADR | Decision |
| --- | --- |
| [YD-0001](/yard/adr/yd-0001-two-contexts) | Two bounded contexts: dock-scheduling and yard-management |
| [YD-0002](/yard/adr/yd-0002-appointment-ownership) | DockAppointment moves from inbound-receiving to dock-scheduling |
| [YD-0003](/yard/adr/yd-0003-every-location-change-is-a-move) | Every location change of a trailer is a YardMove |
| [YD-0004](/yard/adr/yd-0004-physical-facts-win) | Physical facts win: arrival, docking and door release are recorded only by yard-management |
| [YD-0005](/yard/adr/yd-0005-pickups-from-cpt) | Outbound pickups come from the fleet CPT schedule, never from the retail network |

## dock-scheduling

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0001-dock-scheduling-bounded-context.md) | Dock Scheduling is a bounded context of the yard domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0002-aggregates-invariants-and-assumptions.md) | Aggregates, invariants, error names and assumptions | Accepted; amended in part by 0011 (the legacy importer). |
| [0003](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0003-consumed-contracts-and-local-copies.md) | Consumed contracts and local copies | Accepted; amended in part by 0011 (the legacy importer's consumed row and group). |
| [0004](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0004-cloudevents-catalogue.md) | CloudEvents catalogue | Accepted. |
| [0005](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0005-postgres-persistence-and-outbox.md) | Postgres persistence and the transactional outbox | Accepted. |
| [0006](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0006-analytics-read-side.md) | Analytics read side: an analytics stream, a projector and a schedule-adherence report over a separate analytical database | Accepted (2026-11-06). |
| [0007](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0007-mcp-server.md) | MCP server | Accepted. |
| [0008](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0008-rest-adapter-and-api-composition-root.md) | REST adapter and the API composition root | Accepted. |
| [0009](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0009-kafka-consumers.md) | Kafka consumers | Accepted; amended in part by 0011 (the legacy import consumer). |
| [0010](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0010-door-reassigned-is-an-integration-event.md) | DockAppointmentDoorReassigned is an integration event | Accepted (2026-11-09). |
| [0011](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0011-legacy-importer-removed.md) | The legacy appointment importer is removed (ADR 0019 stage E, dock-scheduling side) | Accepted (2026-11-10). |
| [0012](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0012-carrier-registry.md) | The carrier registry: carriers keyed by SCAC, an opt-in booking rule and three carrier events | Accepted (2026-11-10). |
| [0013](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0013-standard-vocabulary-on-published-facts.md) | Standard vocabulary on published facts: X12 214 status, CBV business step and read-point GLN | Accepted (2026-11-10). |
| [0014](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0014-idempotency-replay-classes.md) | Every problem type has a replay class; a retryable refusal is not stored under the Idempotency-Key | Accepted (2026-11-21). |
| [0015](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0015-a2a-inbound-adapter.md) | A2A inbound adapter: two goal-shaped skills over the MCP use cases | Accepted (2026-12-02). |
| [0016](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0016-agent-planning-and-attribution.md) | Agent planning: attributed appointment facts, a stored reschedule plan, a late-arrival policy and a dock briefing | Accepted (2026-12-02). |
| [0017](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0017-a-retired-door-rehomes-its-appointments.md) | A retired door rehomes its future appointments | Accepted (2026-12-13). |
| [0018](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0018-consumer-groups-wait-for-their-topics-before-joining.md) | Consumer groups wait for their topics before joining | Accepted (2026-12-13). |
| [0019](https://github.com/IQVO/dock-scheduling/blob/develop/docs/adr/0019-fleet-observability-standard-v2.md) | Observability: the fleet observability standard v2 | Accepted (2026-12-25). |

## yard-management

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0001-yard-management-bounded-context.md) | Yard Management is a bounded context of the yard domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0002-aggregates-invariants-and-assumptions.md) | Aggregates, invariants and assumptions | Accepted (2026-11-05). |
| [0003](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0003-consumed-contracts-and-local-copies.md) | Consumed contracts and local copies | Accepted (2026-11-05). |
| [0004](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0004-cloudevents-envelope-and-type-catalogue.md) | CloudEvents envelope and type catalogue | Accepted (2026-11-05); stream split refined by ADR 0010 (DoorWorkCompleted and TrailerDeparted also on the integration topic). |
| [0005](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0005-postgres-persistence-and-outbox.md) | Postgres persistence and the transactional outbox | Accepted (2026-11-06). |
| [0006](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0006-analytics-read-side.md) | Analytics read side: an analytics stream, a projector and yard reports over a separate analytical schema | Accepted (2026-11-06); refined by 0011 (the projector folds twelve kinds, not seven; new reports). |
| [0007](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0007-mcp-server.md) | MCP server | Accepted (2026-11-06). |
| [0008](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0008-rest-adapter-and-api-process.md) | The REST adapter and the API process | Accepted (2026-11-06). |
| [0009](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0009-kafka-consumers.md) | Kafka consumers | Accepted (2026-11-06). |
| [0010](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0010-door-work-and-departure-on-the-integration-topic.md) | DoorWorkCompleted and TrailerDeparted on the integration topic | Accepted (2026-11-09). |
| [0011](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0011-kpi-standard-reports.md) | Yard KPI standard v1: turn time, detention exposure and exception rates | Accepted (2026-11-09). |
| [0012](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0012-standard-identifiers-at-the-gate.md) | Standard identifiers at the gate: ISO 6346 unit numbers, ISO 17712 seal class and a seal state vocabulary | Accepted (2026-11-10). |
| [0013](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0013-dock-safety-interlock.md) | Dock safety interlock: a trailer is secured before door work starts and released before it leaves its door | Accepted (2026-11-10). |
| [0014](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0014-hazmat-and-reefer-placement.md) | Hazmat and reefer placement: a trailer is parked on a spot whose kind its contents allow | Accepted (2026-11-10). |
| [0015](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0015-compliance-inspections.md) | Compliance inspections: versioned checklist templates, an Inspection record and a site-policy gate on dock, load and departure | Accepted (2026-11-11). |
| [0016](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0016-carrier-registry-copy-and-suspended-carrier-gate.md) | Carrier registry copy and the suspended-carrier rule at the gate | Accepted (2026-11-12). |
| [0017](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0017-fleet-observability-standard.md) | Adopt the fleet observability standard: OpenTelemetry on every binary, trace-correlated logs and one business counter | Accepted (2026-11-13). |
| [0018](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0018-standard-vocabulary-on-published-facts.md) | Standard vocabulary on published facts: X12 214 status, CBV business step and CBV disposition | Accepted (2026-11-17). |
| [0019](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0019-idempotency-replay-classes.md) | Every problem type has a replay class; a retryable refusal is not stored under the Idempotency-Key | Accepted (2026-11-18). |
| [0020](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0020-a2a-inbound-adapter.md) | A2A inbound adapter | Accepted (2026-12-02). |
| [0021](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0021-agent-features-next-door-pickup-plan-gaps-time-on-site.md) | Agent features: next-door recommendation, pickup preparation plan, gate-record gaps and time-on-site check | Accepted (2026-12-02). |
| [0022](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0022-relocate-a-trailer-whose-place-closes-or-retires.md) | a trailer at a door that closes or a slot that retires is relocated, or flagged | Accepted. |
| [0023](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0023-consumer-groups-wait-for-their-topics-before-joining.md) | consumer groups wait for their topics before joining | Accepted. |
| [0024](https://github.com/IQVO/yard-management/blob/develop/docs/adr/0024-fleet-observability-standard-v2.md) | Fleet observability standard v2 | Accepted (2026-12-25). |
