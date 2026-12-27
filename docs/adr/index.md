---
id: index
title: Architecture Decision Records
sidebar_label: ADRs
description: Index of ADRs across the fleet, linking to each context's own repository — never copied, so they never drift.
slug: /adr
---

# Architecture Decision Records

Every ADR lives in its owning context's own repository and is published on
that context's own docs site. This page is only an index. Copying ADR content
here would create a second source of truth that drifts, which is what
[Overview](/overview) says this site avoids.

Ten of the older contexts keep their ADRs under `docs/docs/adr/` (`order-management`, `inventory-storage`, `wes-work-planning`, `fulfillment-execution`, `workforce-management`, `facility-layout`, `process-path-management`, `labor-performance`, `warehouse-ops-agent`, `network-inventory-planning`). The other twelve (`workforce-scheduling`, `equipment-management`, `network-fulfillment`, `warehouse-planning`, `product-master`, `returns-processing`, `exception-management`, `inbound-receiving`, `slotting-optimization`, `pick-face-replenishment`, `task-interleaving`, `outbound-shipping`) keep them under `docs/adr/`. The counts below cover numbered ADR files on each repository's `develop` branch, re-read on 2026-12-27 against `origin/develop` (every row). `warehouse-ops-agent` has two files numbered 0027, which is why its file count (43) is one more than its highest number (0042). `workforce-scheduling` and `equipment-management` are built on `develop` and not deployed (neither is in warehouse-infra's `terraform/apps.yaml`).

| Context | ADRs | Newest ADRs | ADR directory |
| --- | --- | --- | --- |
| `order-management` | 59 (0001–0059) | [0059](https://github.com/IQVO/order-management/blob/develop/docs/docs/adr/0059-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0058](https://github.com/IQVO/order-management/blob/develop/docs/docs/adr/0058-allocation-events-carry-the-reservation-bins-and-containers.md) OrderAllocated/OrderPartiallyAllocated lines carry the reservation's bins and containers · [0057](https://github.com/IQVO/order-management/blob/develop/docs/docs/adr/0057-the-outbox-relay-emits-the-producer-span.md) The outbox relay emits the producer span | [`docs/docs/adr`](https://github.com/IQVO/order-management/tree/develop/docs/docs/adr) |
| `inventory-storage` | 64 (0001–0064) | [0064](https://github.com/IQVO/inventory-storage/blob/develop/docs/docs/adr/0064-stock-is-kept-per-lot-and-expiry.md) Stock is kept per lot and expiry · [0063](https://github.com/IQVO/inventory-storage/blob/develop/docs/docs/adr/0063-count-tasks-and-count-policies.md) Count tasks and per-site count policies · [0062](https://github.com/IQVO/inventory-storage/blob/develop/docs/docs/adr/0062-exact-cycle-count-shortfall.md) A cycle count shortfall can remove exactly the missing quantity | [`docs/docs/adr`](https://github.com/IQVO/inventory-storage/tree/develop/docs/docs/adr) |
| `wes-work-planning` | 60 (0001–0061) | [0061](https://github.com/IQVO/wes-work-planning/blob/develop/docs/docs/adr/0061-replenishment-priority-raised.md) Raise the priority of pending replenishment work · [0060](https://github.com/IQVO/wes-work-planning/blob/develop/docs/docs/adr/0060-publish-path-backlog-by-cutoff.md) Publish the path backlog by cutoff · [0059](https://github.com/IQVO/wes-work-planning/blob/develop/docs/docs/adr/0059-fleet-observability-standard-v2.md) Fleet observability standard v2 | [`docs/docs/adr`](https://github.com/IQVO/wes-work-planning/tree/develop/docs/docs/adr) |
| `fulfillment-execution` | 80 (0001–0080) | [0080](https://github.com/IQVO/fulfillment-execution/blob/develop/docs/docs/adr/0080-a-picker-reports-a-short-pick.md) A picker can report a short pick · [0079](https://github.com/IQVO/fulfillment-execution/blob/develop/docs/docs/adr/0079-a-task-waiting-for-equipment-nobody-holds-is-reported-once-by-a-sweep.md) A task waiting for equipment nobody holds is reported once by a sweep · [0078](https://github.com/IQVO/fulfillment-execution/blob/develop/docs/docs/adr/0078-a-stations-equipment-is-readable-from-the-local-copies.md) A station's equipment is readable from the local copies | [`docs/docs/adr`](https://github.com/IQVO/fulfillment-execution/tree/develop/docs/docs/adr) |
| `workforce-management` | 49 (0001–0049) | [0049](https://github.com/IQVO/workforce-management/blob/develop/docs/docs/adr/0049-head-counts-per-process-path.md) Head counts per process path and labour move recommendations · [0048](https://github.com/IQVO/workforce-management/blob/develop/docs/docs/adr/0048-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0047](https://github.com/IQVO/workforce-management/blob/develop/docs/docs/adr/0047-associate-qualifications-as-a-local-copy.md) Associate qualifications as a local copy of workforce-scheduling's registry | [`docs/docs/adr`](https://github.com/IQVO/workforce-management/tree/develop/docs/docs/adr) |
| `facility-layout` | 55 (0001–0055) | [0055](https://github.com/IQVO/facility-layout/blob/develop/docs/docs/adr/0055-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0054](https://github.com/IQVO/facility-layout/blob/develop/docs/docs/adr/0054-aisle-access-profile.md) An aisle declares how its levels are reached: an access profile · [0053](https://github.com/IQVO/facility-layout/blob/develop/docs/docs/adr/0053-announce-slots-stored-under-maintenance.md) Slots stored under maintenance before periods existed are announced once, at boot | [`docs/docs/adr`](https://github.com/IQVO/facility-layout/tree/develop/docs/docs/adr) |
| `process-path-management` | 48 (0001–0048) | [0048](https://github.com/IQVO/process-path-management/blob/develop/docs/docs/adr/0048-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0047](https://github.com/IQVO/process-path-management/blob/develop/docs/docs/adr/0047-reserved-capability-namespaces-for-equipment.md) Three namespaced capability families are reserved for equipment-aware work; this service does not validate them · [0046](https://github.com/IQVO/process-path-management/blob/develop/docs/docs/adr/0046-a2a-card-has-two-catalogue-skills.md) The A2A card offers two catalogue skills, not four per-endpoint ones | [`docs/docs/adr`](https://github.com/IQVO/process-path-management/tree/develop/docs/docs/adr) |
| `labor-performance` | 42 (0001–0042) | [0042](https://github.com/IQVO/labor-performance/blob/develop/docs/docs/adr/0042-fleet-observability-standard-v2.md) Fleet observability standard v2, with no employee data in telemetry · [0041](https://github.com/IQVO/labor-performance/blob/develop/docs/docs/adr/0041-consumers-wait-for-their-topic-before-joining.md) Both Kafka consumers wait for their topic before joining their group · [0040](https://github.com/IQVO/labor-performance/blob/develop/docs/docs/adr/0040-agent-authority-levels.md) Agent authority levels on every MCP tool and A2A skill (AS-1) | [`docs/docs/adr`](https://github.com/IQVO/labor-performance/tree/develop/docs/docs/adr) |
| `warehouse-ops-agent` | 43 (0001–0042) | [0042](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0042-observability-standard-v2.md) Observability standard v2 · [0041](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0041-scheduled-shift-id-next-to-the-legacy-shift-id.md) The optional `scheduledShiftId` travels next to the legacy `shiftId` · [0040](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0040-reasoner-reads-wes-through-peek-queries.md) The LLM reasoner reads wes-work-planning only through its peek_* queries | [`docs/docs/adr`](https://github.com/IQVO/warehouse-ops-agent/tree/develop/docs/docs/adr) |
| `network-fulfillment` | 41 (0001–0041) | [0041](https://github.com/IQVO/network-fulfillment/blob/develop/docs/adr/0041-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0040](https://github.com/IQVO/network-fulfillment/blob/develop/docs/adr/0040-warn-before-the-acknowledgement-deadline.md) Warn before the acknowledgement deadline, not only after it · [0039](https://github.com/IQVO/network-fulfillment/blob/develop/docs/adr/0039-retry-the-release-of-acknowledged-holds.md) Retry the release of an acknowledged order's hold until order-management confirms it | [`docs/adr`](https://github.com/IQVO/network-fulfillment/tree/develop/docs/adr) |
| `warehouse-planning` | 31 (0001–0031) | [0031](https://github.com/IQVO/warehouse-planning/blob/develop/docs/adr/0031-the-shift-projection.md) The shift projection · [0030](https://github.com/IQVO/warehouse-planning/blob/develop/docs/adr/0030-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0029](https://github.com/IQVO/warehouse-planning/blob/develop/docs/adr/0029-the-scheduled-shift-owns-the-shift-window.md) The scheduled shift owns the shift window | [`docs/adr`](https://github.com/IQVO/warehouse-planning/tree/develop/docs/adr) |
| `product-master` | 20 (0001–0020) | [0020](https://github.com/IQVO/product-master/blob/develop/docs/adr/0020-shelf-life-is-declared-per-product.md) Shelf life is declared per product · [0019](https://github.com/IQVO/product-master/blob/develop/docs/adr/0019-stackability-and-orientation-are-declared-per-pack-level.md) Stackability and orientation are declared per pack level · [0018](https://github.com/IQVO/product-master/blob/develop/docs/adr/0018-fleet-observability-standard-v2.md) Fleet observability standard v2 | [`docs/adr`](https://github.com/IQVO/product-master/tree/develop/docs/adr) |
| `network-inventory-planning` | 28 (0001–0028) | [0028](https://github.com/IQVO/network-inventory-planning/blob/develop/docs/docs/adr/0028-computed-policy-proposals.md) Computed policy proposals · [0027](https://github.com/IQVO/network-inventory-planning/blob/develop/docs/docs/adr/0027-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0026](https://github.com/IQVO/network-inventory-planning/blob/develop/docs/docs/adr/0026-withheld-dispatch-is-released-later.md) A withheld dispatch demand is released once the dispatch leg is configured | [`docs/docs/adr`](https://github.com/IQVO/network-inventory-planning/tree/develop/docs/docs/adr) |
| `returns-processing` | 16 (0001–0016) | [0016](https://github.com/IQVO/returns-processing/blob/develop/docs/adr/0016-fleet-observability-standard-v2.md) Adopt fleet observability standard v2 · [0015](https://github.com/IQVO/returns-processing/blob/develop/docs/adr/0015-the-consumers-wait-for-their-topics-before-joining.md) the consumers wait for their topics before joining their groups · [0014](https://github.com/IQVO/returns-processing/blob/develop/docs/adr/0014-rma-received-and-closed-by-the-receipt.md) the receipt moves the RMA to RECEIVED and, once graded, to CLOSED | [`docs/adr`](https://github.com/IQVO/returns-processing/tree/develop/docs/adr) |
| `exception-management` | 22 (0001–0022) | [0022](https://github.com/IQVO/exception-management/blob/develop/docs/adr/0022-fleet-observability-standard-v2.md) fleet observability standard v2 · [0021](https://github.com/IQVO/exception-management/blob/develop/docs/adr/0021-consumers-wait-for-their-topic-before-joining.md) the consumers wait for their topic before joining their group · [0020](https://github.com/IQVO/exception-management/blob/develop/docs/adr/0020-storage-position-block-cases.md) a blocked storage position opens a case; its release closes it | [`docs/adr`](https://github.com/IQVO/exception-management/tree/develop/docs/adr) |
| `inbound-receiving` | 30 (0001–0030) | [0030](https://github.com/IQVO/inbound-receiving/blob/develop/docs/adr/0030-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0029](https://github.com/IQVO/inbound-receiving/blob/develop/docs/adr/0029-receiving-holds-are-published-as-receipt-line-held.md) Receiving holds are published as `ReceiptLineHeld` · [0028](https://github.com/IQVO/inbound-receiving/blob/develop/docs/adr/0028-consumer-groups-wait-for-their-topics-before-joining.md) Consumer groups wait for their topics before joining | [`docs/adr`](https://github.com/IQVO/inbound-receiving/tree/develop/docs/adr) |
| `slotting-optimization` | 17 (0001–0017) | [0017](https://github.com/IQVO/slotting-optimization/blob/develop/docs/adr/0017-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0016](https://github.com/IQVO/slotting-optimization/blob/develop/docs/adr/0016-every-problem-type-has-a-replay-class.md) Every problem type has a replay class · [0015](https://github.com/IQVO/slotting-optimization/blob/develop/docs/adr/0015-agent-authority-levels-and-complete-mcp-surface.md) Agent authority levels and complete MCP surface | [`docs/adr`](https://github.com/IQVO/slotting-optimization/tree/develop/docs/adr) |
| `pick-face-replenishment` | 19 (0001–0019) | [0019](https://github.com/IQVO/pick-face-replenishment/blob/develop/docs/adr/0019-escalate-an-open-request-when-its-face-empties.md) Escalate an open request when its pick face empties · [0018](https://github.com/IQVO/pick-face-replenishment/blob/develop/docs/adr/0018-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0017](https://github.com/IQVO/pick-face-replenishment/blob/develop/docs/adr/0017-consumer-groups-wait-for-their-topics-before-joining.md) Consumer groups wait for their topics before joining | [`docs/adr`](https://github.com/IQVO/pick-face-replenishment/tree/develop/docs/adr) |
| `task-interleaving` | 16 (0001–0016) | [0016](https://github.com/IQVO/task-interleaving/blob/develop/docs/adr/0016-fleet-observability-standard-v2.md) Fleet observability standard v2 · [0015](https://github.com/IQVO/task-interleaving/blob/develop/docs/adr/0015-telemetry-setup-on-every-binary.md) Telemetry.Setup on every binary · [0014](https://github.com/IQVO/task-interleaving/blob/develop/docs/adr/0014-adopt-the-fleet-observability-standard.md) Adopt the fleet observability standard | [`docs/adr`](https://github.com/IQVO/task-interleaving/tree/develop/docs/adr) |
| `outbound-shipping` | 20 (0001–0020) | [0020](https://github.com/IQVO/outbound-shipping/blob/develop/docs/adr/0020-pallet-build-plans-and-load-sequence.md) Pallet build plans and load sequence · [0019](https://github.com/IQVO/outbound-shipping/blob/develop/docs/adr/0019-shipping-unit-identity-receiver-profiles-despatch-advice.md) Shipping-unit identity, receiver profiles and the despatch advice · [0018](https://github.com/IQVO/outbound-shipping/blob/develop/docs/adr/0018-fleet-observability-standard-v2.md) Fleet observability standard v2 | [`docs/adr`](https://github.com/IQVO/outbound-shipping/tree/develop/docs/adr) |
| `workforce-scheduling` | 18 (0001–0018) | [0018](https://github.com/IQVO/workforce-scheduling/blob/develop/docs/adr/0018-time-off-requests.md) Time off requests: the aggregate, the rule it adds to the roster and the one event it raises · [0017](https://github.com/IQVO/workforce-scheduling/blob/develop/docs/adr/0017-observability-standard.md) Observability standard v2 · [0016](https://github.com/IQVO/workforce-scheduling/blob/develop/docs/adr/0016-schedule-adherence.md) Schedule adherence: the attendance copy and whether the roster was met on the floor | [`docs/adr`](https://github.com/IQVO/workforce-scheduling/tree/develop/docs/adr) |
| `equipment-management` | 14 (0001–0014) | [0014](https://github.com/IQVO/equipment-management/blob/develop/docs/adr/0014-read-only-mcp-server.md) A read-only MCP server, as a second pod · [0013](https://github.com/IQVO/equipment-management/blob/develop/docs/adr/0013-observability-standard-v2.md) Fleet observability standard v2 · [0012](https://github.com/IQVO/equipment-management/blob/develop/docs/adr/0012-capability-grammar-follows-the-vocabulary-owner.md) The capability grammar follows the vocabulary owner: access classes are upper case | [`docs/adr`](https://github.com/IQVO/equipment-management/tree/develop/docs/adr) |

`0002-mcp-and-analytics-data-product.md` is `network-fulfillment`'s ADR 0002.

## Cross-cutting decisions worth reading first

Several fleet-wide conventions are recorded once per context, each as that
context's own ADR. The ADR numbers below come from each repository's ADR
titles on `develop`.

- **CloudEvents 1.0 as the mandatory event envelope.** Every context that
  uses Kafka records this decision: order-management 0030,
  inventory-storage 0024, wes-work-planning 0027 (supersedes 0021),
  fulfillment-execution 0032 (supersedes 0027), workforce-management 0026,
  facility-layout 0024, process-path-management 0016, labor-performance
  0021, network-fulfillment 0008, warehouse-planning 0006,
  product-master 0004 and network-inventory-planning 0004.
  `warehouse-ops-agent` uses no Kafka. The [Event Standard](/strategic-design/event-standard-cloudevents)
  page has the fleet-level text, the subdomain table and the cross-service
  `type` catalogue.
- **Transactional outbox.** Every context that publishes events commits them
  in the same database transaction as the aggregate change, and a relay
  sends them to Kafka afterwards. The decision records are
  process-path-management 0003, wes-work-planning 0014,
  labor-performance 0010, workforce-management 0016, inventory-storage
  0017, facility-layout 0018, fulfillment-execution 0020, order-management
  0022, network-fulfillment 0003, warehouse-planning 0007 and
  network-inventory-planning 0003 (with the relay). The
  [Context Map](/strategic-design/context-map) shows how each context
  integrates.
- **Hexagonal ports and adapters.** order-management, inventory-storage,
  wes-work-planning, fulfillment-execution, workforce-management,
  facility-layout and labor-performance record it as their ADR 0001. In
  the other thirteen contexts (process-path-management, warehouse-ops-agent,
  network-fulfillment, warehouse-planning, product-master,
  network-inventory-planning, returns-processing, exception-management,
  inbound-receiving, slotting-optimization, pick-face-replenishment,
  task-interleaving, outbound-shipping), ADR 0001 records the context's
  founding decision instead.
- **RFC 7807 Problem Details.** This is the shared HTTP error convention,
  recorded by inventory-storage 0005, wes-work-planning 0005,
  fulfillment-execution 0005, workforce-management 0005, facility-layout
  0004, process-path-management 0020 and labor-performance 0025.
- **Micro-frontend console architecture.**
  [`warehouse-ops-agent` ADR 0002](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0002-micro-frontend-console-architecture.md)
  establishes the Module Federation console pattern with a thin BFF.
  Adoption ADRs: order-management 0007, inventory-storage 0012,
  workforce-management 0011, facility-layout 0011, fulfillment-execution
  0013, process-path-management 0022, labor-performance 0024 and
  network-fulfillment 0010 and network-inventory-planning 0010 (the `nip_mfe`
  remote).
- **MCP and A2A as inbound adapters.** Nineteen of the twenty contexts expose
  an MCP server next to REST, over the same use cases, each from its own
  `cmd/mcp`: order-management 0010, inventory-storage 0008, wes-work-planning
  0008, fulfillment-execution 0008, workforce-management 0008, facility-layout
  0007, process-path-management 0006, labor-performance 0009,
  network-fulfillment 0002, warehouse-planning 0008, product-master 0005,
  network-inventory-planning 0008, returns-processing 0010,
  exception-management 0009, inbound-receiving 0005, slotting-optimization
  0005, pick-face-replenishment 0007, task-interleaving 0007 and
  outbound-shipping 0013. The same nineteen ship an A2A agent, each from its
  own `cmd/a2a`: order-management 0046, inventory-storage 0048,
  wes-work-planning 0046, fulfillment-execution 0059, workforce-management
  0039, facility-layout 0043, process-path-management 0039, labor-performance
  0036, network-fulfillment 0030, warehouse-planning 0018, product-master
  0012, network-inventory-planning 0020, returns-processing 0008,
  exception-management 0007, inbound-receiving 0016, slotting-optimization
  0013, pick-face-replenishment 0010, task-interleaving 0009 and
  outbound-shipping 0013; in `outbound-shipping` the one ADR 0013 records both
  surfaces. A2A is delegation only, by fleet decision: a skill never proxies
  another context's data, and facts still travel as CloudEvents on Kafka.
  Every MCP tool and A2A skill declares an authority level under the Agentic
  Standard v2 (L1 inform, L2 recommend, L3 act on approval, L4 act within an
  envelope granted by an ADR), and ten contexts record their levels in an ADR
  of their own: order-management 0049, workforce-management 0041,
  process-path-management 0041, product-master 0014, returns-processing 0010,
  exception-management 0009, inbound-receiving 0018, slotting-optimization
  0015, pick-face-replenishment 0012 and task-interleaving 0011. See the
  [Agentic Standard](/architecture/agentic-standard), the
  [Agent Catalogue](/architecture/agent-catalogue) and the
  [A2A Agents](/architecture/a2a-agents) pages. Eight contexts document their
  tool surface and review gate in `docs/docs/mcp/governance-charter.md`, and
  `warehouse-planning` documents its 11 tools in `.claude/rules/mcp.md`.
  `warehouse-ops-agent` is the one context with neither binary: it hosts its
  own read-only MCP server inside `cmd/agent` (15 tools, all carrying
  `ReadOnlyHint`), is a Customer of several of the other contexts' MCP
  surfaces, including `warehouse-planning`'s (its ADR 0013, read tools only)
  and `product-master`'s (its ADR 0020), and is an A2A client
  (`internal/adapters/outbound/a2a`), not an A2A agent. See its
  [API surface](/api-reference/warehouse-ops-agent).
- **REST and MCP identity: adopted, then removed.** Static bearer keys with
  read and read-write scopes were decided fleet-wide in
  [`warehouse-ops-agent` ADR 0005](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0005-rest-identity-static-bearer-scopes.md)
  (2026-09-07). They were removed fleet-wide in
  [`warehouse-ops-agent` ADR 0006](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0006-fleet-wide-auth-removal.md)
  (2026-09-09), with one removal ADR per context, for example
  order-management 0012, inventory-storage 0015, wes-work-planning 0016,
  fulfillment-execution 0022, workforce-management 0018, facility-layout
  0015, process-path-management 0005 and labor-performance 0012. Every
  REST and MCP endpoint in the fleet is unauthenticated by deliberate
  decision. This is a study project, not a production system. Bringing auth
  back would need an explicit new decision from the project owner.
