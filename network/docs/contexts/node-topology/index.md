---
id: index
title: Node Topology
sidebar_label: Node Topology
description: "The authoritative registry of the retail network's physical shape: nodes, their declared operational profiles, lanes, regions and service areas."
---

# Node Topology

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built; the model carries its as-built contracts, and identifiers (`Err...` names, routes, CloudEvents types) are the names the service uses.
:::

<span class="badge-supporting">Supporting</span>

**Node Topology** (`node-topology`, code `NT`, tier `logistics`) is the
authoritative registry of the network's physical shape. It holds every node:
the vendor fulfillment centres, inbound cross-docks and returns centres, and
the network's own sortation centres, delivery stations and air hubs. For each
node it holds the type, the operator, the region, the time zone and the
declared **operational profile** (handling time, operating hours, cutoffs,
throughput cap). It also holds the directed **lanes** between nodes, the
**regions**, and which delivery station serves which postal prefix (the
**service area**). It decides nothing about a single order. Every promise,
assignment and route in the network rests on the facts it publishes. It
consumes no event and calls no other context. Nine CloudEvents types leave it
on `retailnetwork.node-topology.events`.

## This context's pages

| Page | ddd-crew tool or notation it follows |
| --- | --- |
| [Business Context](/network/contexts/node-topology/business-context) | The "why" behind the context (DDD Starter Modelling Process: Understand) |
| [Ubiquitous Language](/network/contexts/node-topology/ubiquitous-language) | Glossary, plus the fleet translation table |
| [Core Domain Chart](/network/contexts/node-topology/core-domain-chart) | [ddd-crew core-domain-charts](https://github.com/ddd-crew/core-domain-charts) |
| [Bounded Context Canvas](/network/contexts/node-topology/bounded-context-canvas) | [ddd-crew bounded-context-canvas](https://github.com/ddd-crew/bounded-context-canvas) v5 |
| [Context Map](/network/contexts/node-topology/context-map) | [ddd-crew context-mapping](https://github.com/ddd-crew/context-mapping) |
| [Aggregate Design Canvas](/network/contexts/node-topology/aggregate-design-canvas) | [ddd-crew aggregate-design-canvas](https://github.com/ddd-crew/aggregate-design-canvas) v1.1 |
| [Domain Events](/network/contexts/node-topology/domain-events) | CloudEvents 1.0 catalogue ([event standard](/network/strategic-design/event-standard-cloudevents)) |
| [Domain Message Flow](/network/contexts/node-topology/domain-message-flow) | [ddd-crew domain-message-flow-modelling](https://github.com/ddd-crew/domain-message-flow-modelling) |
| [EventStorming](/network/contexts/node-topology/eventstorming) | [ddd-crew eventstorming-glossary-cheat-sheet](https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet), process level |
| [Use Cases](/network/contexts/node-topology/use-cases) | Application services, one per command |
| [Class Diagram](/network/contexts/node-topology/class-diagram) | UML class diagram with DDD stereotypes, plus the hexagonal view |
| [Entity Relationship](/network/contexts/node-topology/entity-relationship) | The proposed Postgres schema |
| [Sequence Diagrams](/network/contexts/node-topology/sequence-diagrams) | UML sequence diagrams, one per command use case |

The REST contract is `apis/node-topology/openapi.yaml`, rendered under the
[API reference](/network/api-reference).

## Service and operations

- **Service:** [`IQVO/node-topology`](https://github.com/IQVO/node-topology) on `develop` (`f53353f`,
  2026-10-26): binaries `cmd/api` (REST) and `cmd/mcp` (read-only MCP), and the console
  remote in `web/`.
- **Deployment:** wired in warehouse-infra develop: a `terraform/apps.yaml` entry
  (`database: true`, `frontend_remote: node_topology_mfe`) and `helm-values/node-topology.yaml`
  (MCP enabled, gateway path `/api/mcp/node-topology`). The cluster itself was not checked in this
  refresh.
- **Observability:** [service ADR 0010](https://github.com/IQVO/node-topology/blob/develop/docs/adr/0010-fleet-observability-standard.md),
  *Adopt the fleet observability standard*, Accepted 2026-10-26. Logs, metrics and traces leave
  over OTLP to the otel-collector (`OTEL_EXPORTER_OTLP_ENDPOINT`, chart default
  `otel-collector.observability.svc.cluster.local:4317`; `OTEL_SERVICE_NAME`). The Tier-2
  business counter is `topology.nodes.registered` (unit `{node}`, in
  `internal/adapters/outbound/telemetry/node_metrics.go`), with attribute `outcome` = `registered` or `rejected` and
  `reason` on the outcomes that are not a success. The dashboard queries it as `topology_nodes_registered_total` in warehouse-infra's
  `terraform/dashboards/contexts/node-topology.json`, by `outcome`.

## Elsewhere

- Read-only MCP server (service ADR 0008): `cmd/mcp`, a second binary serving Streamable HTTP
  on `:8090` with no auth; it sources this context's own reads and nothing that writes. Six
  tools: `get_node`, `get_region`, `list_lanes`, `list_nodes`, `list_regions`,
  `resolve_service_area`. The gateway (Kong) exposes it at `/api/mcp/node-topology`, rewritten
  to the server's `/mcp` mount.
- Console remote (service ADR 0009): `web/`, a Vite + React Module Federation remote —
  federation container `node_topology_mfe`, gateway mount `/mfes/node-topology/`, dev/preview
  port `4017` — read-only screens over the existing REST reads, calling only this context's
  API.
- [Node model](/network/network-model/node-model): the network-wide view of node types,
  lane rules and service tiers.
- [ADR 0003: declared and measured capability](/network/adr/0003-declared-and-measured-capability)
  and [ADR 0004: parcel nodes are network-operated](/network/adr/0004-parcel-nodes-are-network-operated).
- [WMS/WES integration](/network/integration/wms-wes-integration): how a
  warehouse-systems site becomes a vendor node, through the Vendor API only.
- The domain-wide [Context Map](/network/strategic-design/context-map).

## On develop since 2026-12-25

- **Disruption declarations** ([ADR 0024](https://github.com/IQVO/node-topology/blob/develop/docs/adr/0024-disruption-declarations.md)): a `Disruption` (weather, strike, closure or other) over nodes, lanes or regions, with a span, an expected delay and a revision. New events `DisruptionDeclared`, `DisruptionRevised`, `DisruptionEnded`, consumed by `order-sourcing` and `delivery-promise`.
- **Deployment:** node-topology's side is in the pinned image; neither consumer's pinned image has the handling yet.

Read from the repository's `develop` branch and the image pins in warehouse-infra
`terraform/targets/k3s.images.yaml` on 2026-12-27; the cluster was not queried. The
other pages of this context, derived from the network model, do not describe this
yet. The REST reference does.
