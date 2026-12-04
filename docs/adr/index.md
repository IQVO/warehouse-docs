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

Ten contexts keep their ADRs under `docs/docs/adr/` (`order-management`, `inventory-storage`, `wes-work-planning`, `fulfillment-execution`, `workforce-management`, `facility-layout`, `process-path-management`, `labor-performance`, `warehouse-ops-agent`, `network-inventory-planning`). The other ten (`network-fulfillment`, `warehouse-planning`, `product-master`, `returns-processing`, `exception-management`, `inbound-receiving`, `slotting-optimization`, `pick-face-replenishment`, `task-interleaving`, `outbound-shipping`) keep them under `docs/adr/`. The counts below cover numbered ADR files on each repository's `develop` branch, re-read on 2026-12-03 against `origin/develop` (every row). `warehouse-ops-agent` has two files numbered 0027, which is why its file count (36) is one more than its highest number (0035).

| Context | ADRs | Newest ADRs | ADR directory |
| --- | --- | --- | --- |
| `order-management` | 57 (0001–0057) | [0057](https://github.com/IQVO/order-management/blob/develop/docs/docs/adr/0057-the-outbox-relay-emits-the-producer-span.md) The outbox relay emits the producer span · [0056](https://github.com/IQVO/order-management/blob/develop/docs/docs/adr/0056-the-projector-dials-only-configured-brokers.md) The projector dials only configured brokers · [0055](https://github.com/IQVO/order-management/blob/develop/docs/docs/adr/0055-postgres-and-kafka-are-the-only-runtime.md) Postgres and Kafka are the only runtime | [`docs/docs/adr`](https://github.com/IQVO/order-management/tree/develop/docs/docs/adr) |
| `inventory-storage` | 54 (0001–0054) | [0054](https://github.com/IQVO/inventory-storage/blob/develop/docs/docs/adr/0054-tote-container-stock-per-container-container-aware-allocation.md) Tote containers, stock per container and container-aware allocation · [0053](https://github.com/IQVO/inventory-storage/blob/develop/docs/docs/adr/0053-idempotency-replay-classes.md) Every problem type has a replay class; a retryable refusal is not stored · [0052](https://github.com/IQVO/inventory-storage/blob/develop/docs/docs/adr/0052-held-stock-and-disposition.md) Held stock and disposition | [`docs/docs/adr`](https://github.com/IQVO/inventory-storage/tree/develop/docs/docs/adr) |
| `wes-work-planning` | 50 (0001–0050) | [0050](https://github.com/IQVO/wes-work-planning/blob/develop/docs/docs/adr/0050-every-problem-type-has-a-replay-class.md) Every problem type has a replay class; a retryable refusal is not stored · [0049](https://github.com/IQVO/wes-work-planning/blob/develop/docs/docs/adr/0049-charge-forecast-and-shift-plan-move-to-warehouse-planning.md) The charge forecast and the shift plan move to warehouse-planning · [0048](https://github.com/IQVO/wes-work-planning/blob/develop/docs/docs/adr/0048-site-and-forward-pick-face-on-released-work.md) Released work carries its site; pick plans carry a forward pick face | [`docs/docs/adr`](https://github.com/IQVO/wes-work-planning/tree/develop/docs/docs/adr) |
| `fulfillment-execution` | 66 (0001–0066) | [0066](https://github.com/IQVO/fulfillment-execution/blob/develop/docs/docs/adr/0066-idempotency-replay-classes.md) Every problem type has a replay class; a retryable refusal is not stored · [0065](https://github.com/IQVO/fulfillment-execution/blob/develop/docs/docs/adr/0065-the-orders-site-travels-from-work-released-to-package-manifested.md) The order's site travels from WorkReleased to PackageManifested · [0064](https://github.com/IQVO/fulfillment-execution/blob/develop/docs/docs/adr/0064-per-stop-work-clock-behind-the-batch.md) The per-stop work clock | [`docs/docs/adr`](https://github.com/IQVO/fulfillment-execution/tree/develop/docs/docs/adr) |
| `workforce-management` | 44 (0001–0044) | [0044](https://github.com/IQVO/workforce-management/blob/develop/docs/docs/adr/0044-idempotency-replay-classes.md) Every problem type has an idempotency replay class; a RETRYABLE refusal is not stored · [0043](https://github.com/IQVO/workforce-management/blob/develop/docs/docs/adr/0043-propose-heads-from-the-published-labour-plan.md) Propose heads from warehouse-planning's published labour plan · [0042](https://github.com/IQVO/workforce-management/blob/develop/docs/docs/adr/0042-idempotency-key-wire-pattern.md) The Idempotency-Key schema states the wire value; the middleware enforces the key exactly | [`docs/docs/adr`](https://github.com/IQVO/workforce-management/tree/develop/docs/docs/adr) |
| `facility-layout` | 48 (0001–0048) | [0048](https://github.com/IQVO/facility-layout/blob/develop/docs/docs/adr/0048-automated-storage-location-type.md) The `AutomatedStorage` location type · [0047](https://github.com/IQVO/facility-layout/blob/develop/docs/docs/adr/0047-concurrent-creation-race.md) Exactly one concurrent creation of the same code wins; the loser gets the duplicate refusal · [0046](https://github.com/IQVO/facility-layout/blob/develop/docs/docs/adr/0046-idempotency-replay-classes.md) Every problem type has an idempotency replay class; a retryable refusal is not stored | [`docs/docs/adr`](https://github.com/IQVO/facility-layout/tree/develop/docs/docs/adr) |
| `process-path-management` | 44 (0001–0044) | [0044](https://github.com/IQVO/process-path-management/blob/develop/docs/docs/adr/0044-deployment-converges-the-declared-catalogue.md) The deployment converges the declared catalogue: a hook Job runs the seed, the operator script stays · [0043](https://github.com/IQVO/process-path-management/blob/develop/docs/docs/adr/0043-every-problem-type-has-a-replay-class.md) Every problem type has a replay class; a retryable refusal is not stored · [0042](https://github.com/IQVO/process-path-management/blob/develop/docs/docs/adr/0042-process-flows.md) Process flows: the ordered stages work passes through | [`docs/docs/adr`](https://github.com/IQVO/process-path-management/tree/develop/docs/docs/adr) |
| `labor-performance` | 39 (0001–0039) | [0039](https://github.com/IQVO/labor-performance/blob/develop/docs/docs/adr/0039-idempotency-replay-classes.md) Every problem type has an idempotency replay class; a retryable refusal is not stored · [0038](https://github.com/IQVO/labor-performance/blob/develop/docs/docs/adr/0038-labor-standards-on-the-integration-topic-and-site-scope.md) Labor standards on the integration topic, with an optional site scope · [0037](https://github.com/IQVO/labor-performance/blob/develop/docs/docs/adr/0037-adopt-fleet-rest-api-guideline.md) Adopt the fleet REST API guideline | [`docs/docs/adr`](https://github.com/IQVO/labor-performance/tree/develop/docs/docs/adr) |
| `warehouse-ops-agent` | 36 (0001–0035) | [0035](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0035-yard-and-dock-slice.md) Yard and dock slice (act slice #3) · [0034](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0034-wes-edge-watch-pick-face-replenishment-and-task-interleaving.md) WES-edge watch: pick-face-replenishment and task-interleaving consumed in the daily brief · [0033](https://github.com/IQVO/warehouse-ops-agent/blob/develop/docs/docs/adr/0033-act-problem-types-have-a-replay-class.md) Every act problem type has a replay class | [`docs/docs/adr`](https://github.com/IQVO/warehouse-ops-agent/tree/develop/docs/docs/adr) |
| `network-fulfillment` | 37 (0001–0037) | [0037](https://github.com/IQVO/network-fulfillment/blob/develop/docs/adr/0037-retry-the-refusals-the-callees-release.md) Retry, under the same `Idempotency-Key`, the refusals the callees release (replay class `RETRYABLE`) · [0036](https://github.com/IQVO/network-fulfillment/blob/develop/docs/adr/0036-purchase-order-keyed-read.md) A purchase order is read by its number: `GET /purchase-orders/{poNumber}` · [0035](https://github.com/IQVO/network-fulfillment/blob/develop/docs/adr/0035-site-map-for-held-orders.md) A site map turns the network's site into the warehouse site on the held order | [`docs/adr`](https://github.com/IQVO/network-fulfillment/tree/develop/docs/adr) |
| `warehouse-planning` | 26 (0001–0026) | [0026](https://github.com/IQVO/warehouse-planning/blob/develop/docs/adr/0026-idempotency-replay-classes.md) Idempotency replay classes: every problem type is FINAL, OUTCOME or RETRYABLE · [0025](https://github.com/IQVO/warehouse-planning/blob/develop/docs/adr/0025-process-flows-from-process-path-management.md) Process flows come from process-path-management · [0024](https://github.com/IQVO/warehouse-planning/blob/develop/docs/adr/0024-forecast-demand-and-plan-scenarios.md) Forecast demand and what-if capacity plan scenarios | [`docs/adr`](https://github.com/IQVO/warehouse-planning/tree/develop/docs/adr) |
| `product-master` | 15 (0001–0015) | [0015](https://github.com/IQVO/product-master/blob/develop/docs/adr/0015-every-problem-type-has-a-replay-class.md) Every problem type has a replay class; a RETRYABLE refusal is not stored · [0014](https://github.com/IQVO/product-master/blob/develop/docs/adr/0014-agent-authority-levels-and-complete-mcp-surface.md) Agent authority levels and complete MCP surface · [0013](https://github.com/IQVO/product-master/blob/develop/docs/adr/0013-adopt-the-fleet-rest-api-guideline.md) Adopt the fleet REST API guideline | [`docs/adr`](https://github.com/IQVO/product-master/tree/develop/docs/adr) |
| `network-inventory-planning` | 24 (0001–0024) | [0024](https://github.com/IQVO/network-inventory-planning/blob/develop/docs/docs/adr/0024-every-problem-type-has-a-replay-class.md) Every problem type has a replay class · [0023](https://github.com/IQVO/network-inventory-planning/blob/develop/docs/docs/adr/0023-cancelled-transfer-holds-no-reservation.md) A transfer cancelled after allocation holds no reservation · [0022](https://github.com/IQVO/network-inventory-planning/blob/develop/docs/docs/adr/0022-cancel-after-allocation-compensation.md) Cancel-after-allocation — the transfer saga's compensation leg | [`docs/docs/adr`](https://github.com/IQVO/network-inventory-planning/tree/develop/docs/docs/adr) |
| `returns-processing` | 13 (0001–0013) | [0013](https://github.com/IQVO/returns-processing/blob/develop/docs/adr/0013-retry-the-refusals-the-network-releases.md) retry, under the same Idempotency-Key, the refusals the network releases (replay class RETRYABLE) · [0012](https://github.com/IQVO/returns-processing/blob/develop/docs/adr/0012-network-return-advices-poller.md) The network return-advices poller (the first vendor-connectivity seam) · [0011](https://github.com/IQVO/returns-processing/blob/develop/docs/adr/0011-adopt-the-fleet-observability-standard.md) Adopt the fleet observability standard | [`docs/adr`](https://github.com/IQVO/returns-processing/tree/develop/docs/adr) |
| `exception-management` | 15 (0001–0015) | [0015](https://github.com/IQVO/exception-management/blob/develop/docs/adr/0015-every-problem-type-has-a-replay-class.md) every problem type has a replay class; a retryable refusal is not stored · [0014](https://github.com/IQVO/exception-management/blob/develop/docs/adr/0014-adopt-the-fleet-observability-standard.md) adopt the fleet observability standard · [0013](https://github.com/IQVO/exception-management/blob/develop/docs/adr/0013-analytics-read-side.md) the analytics read side | [`docs/adr`](https://github.com/IQVO/exception-management/tree/develop/docs/adr) |
| `inbound-receiving` | 28 (0001–0028) | [0028](https://github.com/IQVO/inbound-receiving/blob/develop/docs/adr/0028-consumer-groups-wait-for-their-topics-before-joining.md) Consumer groups wait for their topics before joining · [0027](https://github.com/IQVO/inbound-receiving/blob/develop/docs/adr/0027-idempotency-replay-classes-a-retryable-refusal-is-not-stored.md) Idempotency replay classes — a retryable refusal is not stored · [0026](https://github.com/IQVO/inbound-receiving/blob/develop/docs/adr/0026-receiving-tolerance-policy-bands-override-and-hard-stop.md) Receiving tolerance policy — auto-accept within band, override with reason, hard stop (IF-8) | [`docs/adr`](https://github.com/IQVO/inbound-receiving/tree/develop/docs/adr) |
| `slotting-optimization` | 16 (0001–0016) | [0016](https://github.com/IQVO/slotting-optimization/blob/develop/docs/adr/0016-every-problem-type-has-a-replay-class.md) Every problem type has a replay class · [0015](https://github.com/IQVO/slotting-optimization/blob/develop/docs/adr/0015-agent-authority-levels-and-complete-mcp-surface.md) Agent authority levels and complete MCP surface · [0014](https://github.com/IQVO/slotting-optimization/blob/develop/docs/adr/0014-adopt-the-fleet-rest-api-guideline.md) Adopt the fleet REST API guideline | [`docs/adr`](https://github.com/IQVO/slotting-optimization/tree/develop/docs/adr) |
| `pick-face-replenishment` | 15 (0001–0015) | [0015](https://github.com/IQVO/pick-face-replenishment/blob/develop/docs/adr/0015-demand-cover-policy.md) the DEMAND_COVER policy kind — days of cover from order-management's site/SKU demand · [0014](https://github.com/IQVO/pick-face-replenishment/blob/develop/docs/adr/0014-every-problem-type-has-a-replay-class.md) Every problem type has a replay class; a retryable refusal is not stored · [0013](https://github.com/IQVO/pick-face-replenishment/blob/develop/docs/adr/0013-adopt-the-fleet-observability-standard.md) Adopt the fleet observability standard | [`docs/adr`](https://github.com/IQVO/pick-face-replenishment/tree/develop/docs/adr) |
| `task-interleaving` | 14 (0001–0014) | [0014](https://github.com/IQVO/task-interleaving/blob/develop/docs/adr/0014-adopt-the-fleet-observability-standard.md) Adopt the fleet observability standard · [0013](https://github.com/IQVO/task-interleaving/blob/develop/docs/adr/0013-every-problem-type-has-a-replay-class.md) Every problem type has a replay class; a retryable refusal is not stored · [0012](https://github.com/IQVO/task-interleaving/blob/develop/docs/adr/0012-pick-a-first-class-interleaving-candidate.md) PICK is a first-class interleaving candidate | [`docs/adr`](https://github.com/IQVO/task-interleaving/tree/develop/docs/adr) |
| `outbound-shipping` | 14 (0001–0014) | [0014](https://github.com/IQVO/outbound-shipping/blob/develop/docs/adr/0014-load-audit-and-closure-checklist.md) Load audit and closure checklist: two read tools over the local copies · [0013](https://github.com/IQVO/outbound-shipping/blob/develop/docs/adr/0013-agent-surfaces.md) Agent surfaces: MCP read parity and a read-only A2A agent · [0012](https://github.com/IQVO/outbound-shipping/blob/develop/docs/adr/0012-every-problem-type-has-a-replay-class.md) Every problem type has a replay class; a retryable refusal is not stored | [`docs/adr`](https://github.com/IQVO/outbound-shipping/tree/develop/docs/adr) |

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
