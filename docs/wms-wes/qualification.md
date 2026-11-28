---
id: qualification
title: Qualifying each bounded context as WMS or WES
sidebar_label: Qualification of 17 of 20 contexts
description: The five tests from the industry reference applied to every bounded context of the fleet, with the verdict, the ISA-95 level, the decision horizon, the Interact Analysis WES criteria and where the industry category differs from the fleet's CloudEvents tier.
---

# Qualifying each bounded context as WMS or WES

This page applies the five tests from the
[industry reference](/wms-wes/industry-reference#the-tests-this-site-applies)
to seventeen of the twenty contexts on this site. Every verdict is backed by code on
`develop` (routes, events, domain packages); `pick-face-replenishment` and
`task-interleaving` were qualified the same way on 2026-11-28, against their
`origin/develop` (see [how](#how-pick-face-replenishment-and-task-interleaving-were-qualified) below). The
newest context, `outbound-shipping` (`wms`, Supporting; released `v0.1.0`, registered in
`warehouse-infra` and applied to k3s since 2026-11-12), has no row at all yet, like `returns-processing` and
`exception-management`. The detailed evidence for each
context is in its card on [WMS tier](/wms-wes/wms-tier) or
[WES tier](/wms-wes/wes-tier), except for those two, whose evidence is in their
rows and in the note below (they have no card yet).

Two labels appear side by side throughout this section. Do not confuse them:

- **Fleet tier.** The `<subdomain>` segment of every CloudEvents `type` the
  context publishes, `com.warehouse.<subdomain>.<context>.<entity>.<Event>`.
  `wms` is facility-layout, inventory-storage, product-master,
  inbound-receiving, slotting-optimization,
  pick-face-replenishment (built and deployed), returns-processing
  (registered in `warehouse-infra`) and outbound-shipping (released
  `v0.1.0`, registered in `warehouse-infra`, applied to k3s since 2026-11-12); `wes` is every other context,
  `task-interleaving` (built and deployed) among them. The
  [Event Standard](/strategic-design/event-standard-cloudevents#what-the-subdomain-segment-means)
  defines it as a fixed contract label, not an industry category: `wms` is the
  item, location and inventory masters plus the contexts that keep stock in
  place, `wes` is everything else.
- **Industry category.** What Gartner, MHI and Interact Analysis would call
  the software, using the tests below.

## The decision path

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 16, "rankSpacing": 28, "padding": 6}}}%%
flowchart TB
    START(["A bounded context"]) --> Q1{"Controls equipment<br/>deterministically?<br/>ISA-95 level 2"}
    Q1 -->|"yes"| WCS["<b>WCS</b><br/>no context today"]
    Q1 -->|"no"| Q2{"Decides across sites,<br/>sales channels or a<br/>planning horizon?"}
    Q2 -->|"yes"| ABOVE["<b>Above the WMS</b><br/>OMS, network, planning"]
    Q2 -->|"no"| Q3{"Decides by itself WHEN<br/>and WHERE floor work runs?"}
    Q3 -->|"yes"| WES["<b>WES</b><br/>execution"]
    Q3 -->|"no"| Q4{"Owns the definitions a<br/>WES decision runs on?"}
    Q4 -->|"yes"| WESCFG["<b>WES</b><br/>configuration"]
    Q4 -->|"no"| Q5{"Owns a core transaction or<br/>its master data? receive,<br/>put away, store, count, pick,<br/>pack, ship, items, locations"}
    Q5 -->|"yes"| CORE["<b>WMS core</b>"]
    Q5 -->|"no"| Q6{"Owns labor, slotting<br/>or dock scheduling?"}
    Q6 -->|"yes"| EXT["<b>WMS extended</b>"]
    Q6 -->|"no"| SUPPORT["<b>Cross-tier</b><br/>decision support"]

    classDef wms fill:#ccfbf1,stroke:#0f766e,color:#042f2e
    classDef wes fill:#dbeafe,stroke:#1e3a8a,color:#172554
    classDef above fill:#ede9fe,stroke:#6d28d9,color:#2e1065
    classDef wcs fill:#fef3c7,stroke:#b45309,color:#451a03,stroke-dasharray: 4 3
    classDef other fill:#f1f5f9,stroke:#475569,color:#0f172a
    class CORE,EXT wms
    class WES,WESCFG wes
    class ABOVE above
    class WCS wcs
    class SUPPORT other
```

The order of the questions matters. A context that runs pick and pack
transactions *and* decides which station gets which task
(`fulfillment-execution`) stops at WES, because orchestration is the
narrower, rarer property. The sources describe the WES as the layer that
decides "the timing and location of order processing".[5][6]

## The verdicts

| Bounded context | Fleet tier | Industry category | ISA-95 level | Decision horizon | DDD class | Tier match? |
| --- | --- | --- | --- | --- | --- | --- |
| [`facility-layout`](/wms-wes/wms-tier#facility-layout) | `wms` | **WMS core**: location master | 3 | days to months | Generic | yes |
| [`product-master`](/wms-wes/wms-tier#product-master) | `wms` | **WMS core**: item master | 3 | days | Supporting | yes |
| [`inventory-storage`](/wms-wes/wms-tier#inventory-storage) | `wms` | **WMS core**: put away, store, count, allocate, move | 3 | seconds (per transaction) | Core | yes |
| [`inbound-receiving`](/wms-wes/wms-tier#inbound-receiving) | `wms` | **WMS core**: receive; plus WMS-extended dock scheduling | 3 | hours | Supporting | yes |
| [`slotting-optimization`](/wms-wes/wms-tier#slotting-optimization) | `wms` | **WMS extended**: slotting | 3 | days to weeks | Supporting | yes |
| [`pick-face-replenishment`](/contexts/pick-face-replenishment) | `wms` | **WMS core** (judged): replenishment, the stock move that keeps a forward pick face pickable. It owns the policy (`ReplenishmentPolicy`, `internal/domain/policy/policy.go`) and the request (`Plan`, `Complete`, `internal/domain/replenishment/request.go`), sized by `Detect` (`internal/domain/detection/detector.go`); the ledger move is inventory-storage's and the floor work is planned by `wes-work-planning` (`apis/openapi.yaml`: "moves no stock and creates no floor work"). Not WES: it releases no work. Not extended: no labor, slotting or dock code is evidenced. Five tests: [below](#how-pick-face-replenishment-and-task-interleaving-were-qualified) | 3 | seconds (one decision per stock-level or demand event; days of cover is a policy parameter) | Supporting | yes |
| [`task-interleaving`](/contexts/task-interleaving) | `wes` | **Advisory, not WES by the tests**: it ranks the open tasks nearest to a station (`Recommend`, `internal/domain/recommend/recommend.go`) and publishes `InterleavingHintIssued` (`IssueHint`, `internal/domain/stationtrip/trip.go`); `fulfillment-execution`'s `claimNext` decides what runs and reads the hint only as a tie-break inside one priority band (`apis/openapi.yaml`: "nothing in this API assigns work to a worker"). 0 of 3 Interact Analysis criteria. Gartner's 2015 list names task interleaving among WMS functions[2], but the context owns no WMS transaction. Five tests: [below](#how-pick-face-replenishment-and-task-interleaving-were-qualified) | 3 (an advisor to a level-3 dispatch decision; no equipment control) | seconds (the hint's TTL, 90 s in the API example, `hintTtlSeconds`) | Supporting | no |
| [`wes-work-planning`](/wms-wes/wes-tier#wes-work-planning) | `wes` | **WES**: dynamic release and flow balancing | 3 | minutes | Core | yes |
| [`fulfillment-execution`](/wms-wes/wes-tier#fulfillment-execution) | `wes` | **WES**: task dispatch to stations; runs the WMS pick, pack and ship-verify transactions | 3 | seconds to minutes | Core | yes |
| [`process-path-management`](/wms-wes/wes-tier#process-path-management) | `wes` | **WES configuration**: process paths and shipping cutoffs | 3 | days | Generic | yes |
| [`workforce-management`](/wms-wes/wes-tier#workforce-management) | `wes` | **WMS extended**: labor management | 3 | a shift | Supporting | no |
| [`labor-performance`](/wms-wes/wes-tier#labor-performance) | `wes` | **WMS extended**: labor standards and performance | 3 | after the fact | Supporting | no |
| [`warehouse-planning`](/wms-wes/wes-tier#warehouse-planning) | `wes` | **Above the WMS**: capacity planning | 3 to 4 | days to weeks | Core | no |
| [`order-management`](/wms-wes/wes-tier#order-management) | `wes` | **Above the WMS**: order management; plus the WMS order-allocation step | 4, allocation at 3 | seconds to hours | Generic/Supporting | no |
| [`network-inventory-planning`](/wms-wes/wes-tier#network-inventory-planning) | `wes` | **Above the WMS**: network inventory deployment and transfers | 4 | days | Core | no |
| [`network-fulfillment`](/wms-wes/wes-tier#network-fulfillment) | `wes` | **Above the WMS**: sales-channel integration (anti-corruption layer) | 4 | hours | Supporting | no |
| [`warehouse-ops-agent`](/wms-wes/wes-tier#warehouse-ops-agent) | `wes` (publishes no events) | **Cross-tier decision support**: advisory (read-only apart from two human-confirmed act slices), spans WMS and WES | spans 3 | minutes to hours | Supporting | no |
| WCS | none | **WCS** | 2 | seconds | none | not built |

The ISA-95 levels follow KNAPP's mapping of the categories onto ISA-95.[9] The
decision horizon is how far ahead the context's own decisions look, read from
its commands and events. It is an indicator for comparison, not a measured
latency. The DDD class column repeats the
[Subdomain Classification](/strategic-design/subdomain-classification).

### Count

| Industry category | Contexts |
| --- | --- |
| WMS core | 5: facility-layout, product-master, inventory-storage, inbound-receiving, pick-face-replenishment (judged) |
| WMS extended | 3: slotting-optimization, workforce-management, labor-performance |
| WES (execution and configuration) | 3: wes-work-planning, fulfillment-execution, process-path-management |
| Above the WMS | 4: warehouse-planning, order-management, network-inventory-planning, network-fulfillment |
| Cross-tier decision support | 1: warehouse-ops-agent |
| Advisory, not WES by the tests | 1: task-interleaving |
| WCS | 0: the seam is reserved in fulfillment-execution, nothing implements it |

### How `pick-face-replenishment` and `task-interleaving` were qualified

The two rows were qualified on 2026-11-28 against `origin/develop` of
`pick-face-replenishment` (commit `4b64a94e`, which carries the `DEMAND_COVER`
policy of its ADR 0015) and of `task-interleaving` (commit `92f956d9`), read
with `git show` and `git grep` only, the way the cards on the tier pages were
derived: the five tests of the industry reference, each answered from a file
path and a symbol, never from the CloudEvents tier. What the code *measures*
(an aggregate, a function, a published type, a default, the presence or absence
of an adapter) is cited as such; what it *judges* (core against extended, WES
against advisory) is marked "judged". "Not evidenced" below means the thing was
not found in the code reviewed, not that it cannot exist. The outcome:
`pick-face-replenishment` is WMS software, judged core, and its `wms` tier
matches; `task-interleaving` is an advisory hint that none of the five tests
calls a WES, so its `wes` tier does not match (the tier is a contract label
and stays).

| Test | `pick-face-replenishment` | `task-interleaving` |
| --- | --- | --- |
| 1. WMS core | **Yes, judged core.** Gartner's 2015 list names replenishment among WMS functions.[2] The context owns `ReplenishmentPolicy` (`internal/domain/policy/policy.go`, kinds `MIN_MAX` and `DEMAND_COVER`) and `ReplenishmentRequest` (`Plan`, `Complete`, `Cancel` in `internal/domain/replenishment/request.go`); `Detect` (`internal/domain/detection/detector.go`) is the rule that raises one and `Evaluator.planAndStore` (`internal/application/usecases/evaluator.go`) stores it and hands it to the outbox. By the standard the `inbound-receiving` card applies to receive, owning the document and handing the stock to inventory-storage is owning the transaction: this service "moves no stock and creates no floor work" (`apis/openapi.yaml`, info description) and closes a request on inventory-storage's `StockRelocated` (`Complete`). Judged core rather than extended because the decision is taken per stock-level or demand event in seconds, the cadence of the core transactions, not the days-to-weeks of slotting or the shift of labor, and because the extended set Gartner names is labor and slotting.[1][2] | **No.** It owns `InterleavingPolicy` (per site, `internal/domain/policy/policy.go`) and `StationTrip` (per station, `internal/domain/stationtrip/trip.go`); none of receive, put away, store, count, pick, pack, ship or their master data is evidenced in the code reviewed (domain packages `policy`, `recommend`, `stationtrip`, `travel`). Gartner's 2015 list names task interleaving among WMS functions[2], but a WMS function is not a WMS transaction. |
| 2. WMS extended | **No.** No labor, slotting or dock scheduling is evidenced in the code reviewed; the slot plan arrives as a conformist copy (`SlotPlanApproved`, `apis/asyncapi.yaml`), the slotting decision being `slotting-optimization`'s. | **No.** No labor, slotting or dock scheduling is evidenced in the code reviewed; the policy is a detour bound, a candidate cap, a hint TTL and the eligible task types (`Settings`, `policy.go`). |
| 3. WES | **No.** It decides neither when nor where floor work runs: it publishes `ReplenishmentRequested` (`apis/asyncapi.yaml`) and `wes-work-planning` plans it, `fulfillment-execution` runs it and inventory-storage records the move (ADR 0001, Exclusions: "It never creates floor work itself"). The source-bin choice (`FullestReserve.Choose`, `internal/domain/detection/source.go`) picks where stock comes from, not where work goes. Interact Analysis criteria: 0 of 3: no release, no sub-system orchestrated (no outbound HTTP or MCP client is evidenced in `internal/` or `cmd/`), no people or machines. | **No, it advises.** `Recommend` (`internal/domain/recommend/recommend.go`) ranks the open tasks by detour and `IssueHint` (`trip.go`) publishes `InterleavingHintIssued`; "nothing in this API assigns work to a worker" (`apis/openapi.yaml`, info description), `claimNext` in `fulfillment-execution` stays the only claim path and reads the hint as a tie-break inside one priority band, fail-open (ADR 0001). No `assign` is evidenced in `internal/domain` or `internal/application`. Interact Analysis criteria: 0 of 3: no release (the pool arrives as `TaskAvailable`, already released), no sub-system orchestrated, no people or machines. |
| 4. WCS | **No.** No equipment, PLC, conveyor or fleet-manager integration is evidenced in the code reviewed; the outbound adapters under `internal/adapters/outbound/` are the outbox, Kafka, Postgres, the analytics store and telemetry. | **No.** Same: the outbound adapters under `internal/adapters/outbound/` are the outbox, Kafka, Postgres and the analytics store. |
| 5. Above the WMS | **No.** Every aggregate is keyed by one site (`Policy{SiteID, SKU}`, `Request.SiteID()`); `DEMAND_COVER` consumes order-management's `SiteSkuDemandChanged` as a conformist local copy (ADR 0015) to size a move inside that site. The 7-day window and the 3-day target (`DefaultDemandWindowDays`, `DefaultTargetDaysOfCover`, `policy.go`) are policy parameters of a per-face stock decision, not a planning horizon no single WMS owns. | **No.** One site per policy and per hint (`site_id` on `InterleavingHintIssued`); no cross-site, cross-channel or planning-horizon code is evidenced in the code reviewed. |

## The picture: industry category against fleet tier

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 12, "rankSpacing": 30, "padding": 6}}}%%
flowchart LR
    subgraph FWMS["Fleet tier wms"]
        direction TB
        FL["facility-layout"]
        PM["product-master"]
        INV["inventory-storage"]
        INB["inbound-receiving"]
        SO["slotting-optimization"]
        PFR["pick-face-replenishment"]
    end
    subgraph FWES["Fleet tier wes"]
        direction TB
        WWP["wes-work-planning"]
        FE["fulfillment-execution"]
        PPM["process-path-management"]
        WFM["workforce-management"]
        LP["labor-performance"]
        WPL["warehouse-planning"]
        OM["order-management"]
        NIP["network-inventory-planning"]
        NF["network-fulfillment"]
        OA["warehouse-ops-agent"]
        TI["task-interleaving"]
    end
    subgraph IND["Industry category"]
        direction TB
        C1["WMS core"]
        C2["WMS extended"]
        C3["WES"]
        C4["Above the WMS"]
        C5["Cross-tier support"]
        C6["Advisory, not WES by the tests"]
    end
    FL --> C1
    PM --> C1
    INV --> C1
    INB --> C1
    SO --> C2
    PFR --> C1
    TI ==> C6
    WWP --> C3
    FE --> C3
    PPM --> C3
    WFM ==> C2
    LP ==> C2
    WPL ==> C4
    OM ==> C4
    NIP ==> C4
    NF ==> C4
    OA ==> C5

    classDef wms fill:#ccfbf1,stroke:#0f766e,color:#042f2e
    classDef wes fill:#dbeafe,stroke:#1e3a8a,color:#172554
    classDef above fill:#ede9fe,stroke:#6d28d9,color:#2e1065
    classDef other fill:#f1f5f9,stroke:#475569,color:#0f172a
    class FL,PM,INV,INB,SO,PFR,C1,C2 wms
    class WWP,FE,PPM,WFM,LP,WPL,OM,NIP,NF,OA,TI,C3 wes
    class C4 above
    class C5,C6 other
```

Thin arrows: the industry category matches the fleet tier. Thick arrows: it
does not. Of the six `wms` contexts that have a row, all six are WMS software by the
industry tests, five core and one extended. Of the
eleven `wes` contexts that have a row (`exception-management` has none yet),
three are WES software and `task-interleaving` is an advisory hint the tests do not call a WES. The other seven are labor
management (an extended WMS capability for Gartner[1][2]), software above the
WMS, or the advisory agent.

## Placement by horizon and scope

```mermaid
quadrantChart
    title Decision horizon against scope of the decision
    x-axis Real-time --> Planning horizon
    y-axis One warehouse function --> Several sites or channels
    quadrant-1 Network and channel planning
    quadrant-2 Network and channel execution
    quadrant-3 Warehouse execution
    quadrant-4 Warehouse planning and master data
    fulfillment-execution: [0.08, 0.18]
    wes-work-planning: [0.2, 0.3]
    inventory-storage: [0.12, 0.4]
    inbound-receiving: [0.32, 0.22]
    workforce-management: [0.45, 0.28]
    labor-performance: [0.58, 0.14]
    process-path-management: [0.7, 0.3]
    product-master: [0.78, 0.18]
    facility-layout: [0.88, 0.26]
    slotting-optimization: [0.74, 0.44]
    warehouse-planning: [0.66, 0.36]
    order-management: [0.26, 0.64]
    network-fulfillment: [0.38, 0.84]
    network-inventory-planning: [0.8, 0.86]
    warehouse-ops-agent: [0.42, 0.56]
    pick-face-replenishment: [0.14, 0.36]
    task-interleaving: [0.06, 0.22]
```

The bottom-left quadrant is the WES and the transactional WMS. The bottom-right
quadrant is the slower WMS: master data, labor standards, slotting and
capacity plans. The top half is everything that looks beyond one warehouse's
floor. The positions are qualitative, chosen from the horizons in the verdict
table. `pick-face-replenishment` and `task-interleaving` sit at the real-time
end, one warehouse function wide: a replenishment decision per stock-level or
demand event, a hint per task completion whose validity is its TTL.

## WES criteria, applied

Interact Analysis's three criteria[6], checked against the two contexts that
decide when and where work runs:

| Criterion | `wes-work-planning` | `fulfillment-execution` |
| --- | --- | --- |
| 1. Dynamic release based on the utilization of the automation equipment | **Partly.** Release is continuous and priority-ordered (earliest CPT first), and a release-fed pool enforces a WIP limit (`internal/domain/release/work_pool.go`). Flow balancing throttles a path (`PathThrottled`, `rebalance_decision.go`). The signal is backlog and path capacity, because the fleet has no automation equipment to read utilization from. | Not its job. It receives already-released work (`WorkReleased`). |
| 2. Orchestrates multiple sub-systems | **Yes, at process-path level.** One work pool per process path in the catalogue, and flow balancing compares the paths' backlog and rates against each other. | **Yes, at station level.** Pull dispatch hands the best-fit pending task to any registered station by capability (`claim_next.go`). |
| 3. Orchestrates both people and machines | **Modelled through labor only.** Path capacity comes from the labor plan Workforce Management commits (`ShiftPlanCommitted`, `GET /paths/{pathId}/labor-plan-view`). Machines appear only as stations in fulfillment-execution. | **Modelled, not exercised.** A station is "occupied by at most one worker/robot at a time" (`internal/domain/station/station.go`), but no robot or equipment integration exists. |

Verdict: the two contexts together are an **embedded WES** (eWES) in Interact
Analysis's terms: a WES that sits above the control layer and does not drive
equipment itself.[6] The WCS seam is deliberate:
`fulfillment-execution/internal/application/ports/equipment.go` declares an
`EquipmentCommandPort` reserved "toward a future WCS / equipment-control
tier", with no methods until an integration is commissioned.

## What this means for the fleet

1. **All six `wms` contexts are WMS software.** The fleet's `wms` label
   and the industry agree for all six: five core (replenishment included, a
   judged call) and one extended.
2. **`wes` means everything outside the WMS master-data and inventory tier**,
   not a warehouse execution system in the industry's narrow sense. Seven of the eleven `wes`
   contexts are labor management, planning, network or channel software, or the
   agent, three are WES software and `task-interleaving` is an advisory hint
   that decides nothing. The Event Standard defines the segment exactly that way
   (2026-10-17): a fixed contract label, never renamed, because it is part of
   every published CloudEvents `type` and a rename would break every producer
   and consumer while telling no consumer anything new. The industry category
   lives on this page instead.
3. **The WES is real but equipment-free.** Release, flow balancing and pull
   dispatch exist. Criterion 1 is met on backlog and capacity signals, not on
   equipment utilization, because no WCS exists.
4. **Four contexts sit above the WMS.** Order promising, channel integration,
   capacity planning and network rebalancing are planning or order-tier
   capabilities (ISA-95 level 4). APQC files network deployment and warehouse
   transfers as distinct processes.[14] These four are where this fleet goes
   further than a single-building WMS and WES.

The capability view of the same fleet is on
[Business Capability Architecture](/business-capability-architecture).

## Sources

- **[1]** [Gartner Peer Insights — Warehouse Management Systems market definition](https://www.gartner.com/reviews/market/warehouse-management-systems)
- **[2]** [Gartner, Magic Quadrant for Warehouse Management Systems (2015 reprint hosted by Oracle)](http://oracle.com/us/corporate/analystreports/gartner-magic-quadrant-wms-2884695.pdf)
- **[5]** [MHI — Cloud vs On-Prem WES (2023)](https://mhi.org/blog/126074/cloud-vs-on-prem-wes)
- **[6]** [Interact Analysis — De-Mystifying the Warehouse Execution System Market (2023)](https://interactanalysis.com/insight/de-mystifying-the-warehouse-execution-system-market)
- **[9]** [KNAPP — From Term Chaos to Order: WMS, WES and WCS defined](https://www.knapp.com/en/insights/blog/from-term-chaos-to-order-wms-wes-and-wcs-defined)
- **[14]** [APQC Process Classification Framework, Cross-Industry v7.4 (PDF)](https://solutions.ifrc.org/sites/default/files/2024-10/K014750_APQC%20Process%20Classification%20Framework%20%28PCF%29%20-%20Cross%20Industry%20-%20PDF%20Version%207.4.pdf)
