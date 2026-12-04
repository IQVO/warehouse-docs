---
id: index
title: Bounded Contexts
sidebar_label: Bounded Contexts
description: "The two yard bounded contexts and their ddd-crew documentation packs."
---

# Bounded Contexts

| Context | Classification | Tier | Pack |
| --- | --- | --- | --- |
| `dock-scheduling` | Supporting | wms | [Open](/yard/contexts/dock-scheduling/) |
| `yard-management` | Supporting | wms | [Open](/yard/contexts/yard-management/) |

Each pack lists the same 14 pages as the network and storefront packs, derived from
the [model](https://github.com/IQVO/warehouse-docs/blob/main/yard/model/model.yaml).

Both services are built on `develop` (merged 2026-11-08), applied to the k3s cluster on 2026-11-10 in a reduced footprint and re-pinned since: dock-scheduling at v0.1.3 (commit `a1a029c`, since 2026-11-16) and yard-management at v0.1.4 (commit `44d605e`, since 2026-11-18; checked 2026-12-02). The api of dock-scheduling and the api and relay of yard-management are switched on; their MCP servers are registered in warehouse-infra and switched off until the cluster has room; their A2A agents are built on `develop` (2026-12-02, dock-scheduling ADR 0015, yard-management ADR 0020), not released and not deployed; the projectors, report services and sweeps are registered and switched off.
