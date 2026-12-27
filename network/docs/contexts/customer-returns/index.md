---
id: index
title: Customer Returns
sidebar_label: Customer Returns
description: "The Supporting commerce-tier context that authorizes a shopper's return of a shipped or delivered order group, decides the disposition at authorization and closes on the graded outcome."
---

# Customer Returns

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built ([`IQVO/customer-returns`](https://github.com/IQVO/customer-returns), decided by [ADR 0012](/network/adr/0012-customer-returns-is-a-bounded-context)); the model carries its as-built contracts, and identifiers (`Err...` names, routes, CloudEvents types) are the names the service uses. Where the model left a choice open, the service's own ADRs 0001 to 0005 record what it does.
:::

<span className="badge-supporting">Supporting</span>

**Customer Returns** (`customer-returns`, code `CR`, tier `commerce`) is the
shopper-facing returns front door of the network. After an order group has
shipped or been delivered, the shopper asks to return it. The context
creates a **return authorization**, decides the **disposition** itself (keep
the goods, bring them to the nearest returns centre of the region, or send
them back to the node that fulfilled the group), links the **reverse labels**
and closes the authorization when a returns centre grades what came back.
It holds no money, no address and no free text: the reason is an enum, unit
prices are the caller's facts and never leave the context, and only the
postal prefix of the group's destination is kept.

Two seams reach other contexts, and both are built on both sides. The
reverse-label route of `shipping-and-tracking` (`POST /return-labels`) and the
return advices and outcomes of `vendor-connectivity` are in those services'
`develop` contracts, so the model draws both. The label call stays
config-gated and off by default: unset, a label request answers
`label-unavailable`. See [Context Map](/network/contexts/customer-returns/context-map).

## Pages

| Page | What it covers | ddd-crew tool |
| --- | --- | --- |
| [Business Context](/network/contexts/customer-returns/business-context) | The problem, the actors, the decisions, what is out of scope | — |
| [Ubiquitous Language](/network/contexts/customer-returns/ubiquitous-language) | Terms (return authorization, disposition, returnless return, graded outcome...) and code identifiers | — |
| [Core Domain Chart](/network/contexts/customer-returns/core-domain-chart) | Why this context is Supporting | [core-domain-charts](https://github.com/ddd-crew/core-domain-charts) |
| [Bounded Context Canvas](/network/contexts/customer-returns/bounded-context-canvas) | Purpose, roles, inbound and outbound messages, decisions | [bounded-context-canvas](https://github.com/ddd-crew/bounded-context-canvas) |
| [Context Map](/network/contexts/customer-returns/context-map) | Every neighbour with direction and pattern, and the two returns seams | [context-mapping](https://github.com/ddd-crew/context-mapping) |
| [Aggregate Design Canvas](/network/contexts/customer-returns/aggregate-design-canvas) | `ReturnAuthorization` and the three read models | [aggregate-design-canvas](https://github.com/ddd-crew/aggregate-design-canvas) |
| [Domain Events](/network/contexts/customer-returns/domain-events) | Four published events, ten consumed | — |
| [Domain Message Flow](/network/contexts/customer-returns/domain-message-flow) | A physical return, a returnless return, cancellation and expiry, and an agent read over MCP or A2A | [domain-message-flow-modelling](https://github.com/ddd-crew/domain-message-flow-modelling) |
| [EventStorming](/network/contexts/customer-returns/eventstorming) | Process-level boards with hotspots | [eventstorming-glossary-cheat-sheet](https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet) |
| [Use Cases](/network/contexts/customer-returns/use-cases) | One section per command, errors mapped to HTTP | — |
| [Class Diagram](/network/contexts/customer-returns/class-diagram) | Domain types and the hexagonal layout | — |
| [Entity Relationship](/network/contexts/customer-returns/entity-relationship) | The tables the service's ADRs name, as a logical view | — |
| [Sequence Diagrams](/network/contexts/customer-returns/sequence-diagrams) | One runtime sequence per key command | — |

## Service and operations

- **Service:** [`IQVO/customer-returns`](https://github.com/IQVO/customer-returns) on `develop` (`5f2d5e6`,
  checked 2026-12-02): binaries `cmd/api` (REST, the outbox relay and the four consumers), `cmd/mcp`
  (read-only MCP server), `cmd/a2a` (read-only A2A agent), `cmd/projector` and `cmd/reports` (the
  analytics read side, switched off in warehouse-infra). The repository carries no console remote.
- **Release:** the MCP server and the A2A agent are released at `v0.1.10` (tag `1740c60`,
  2026-12-02), with the same two tools, one resource, one prompt and one skill as `develop`. The
  chart's routes through the Agent Router (no Kong plugins, no route timeout) are built on
  `develop` after that tag.
- **Deployment:** applied to the k3s cluster (api and agents pods checked 2026-12-02). Wired in
  warehouse-infra develop (`d12d05f`): a `terraform/apps.yaml` entry and
  `helm-values/customer-returns.yaml` with `mcp.enabled: true`, `a2a.enabled: true` and
  `agents.colocate: true`, so `cmd/mcp` and `cmd/a2a` run as the two containers of one
  `customer-returns-agents` Deployment (container ports 8090 and 8093, both probed on
  `/healthz`). The edge routes are REST through Kong at `/api/customer-returns`, and MCP and A2A
  through the Agent Router (Envoy Gateway `agent-router` in `envoy-gateway-system`, warehouse-infra
  ADR 0014 and 0015) at `/api/mcp/customer-returns` (rewritten to `/mcp`) and
  `/api/a2a/customer-returns` (rewritten to `/`); the host edge of the Agent Router is
  `http://localhost:8010`. No auth on REST, MCP or A2A: the in-cluster boundary is the access
  control.
- **MCP** ([service ADR 0006](https://github.com/IQVO/customer-returns/blob/develop/docs/adr/0006-read-only-mcp-server.md),
  authority levels per ADR 0011): `cmd/mcp`, Streamable HTTP (stateless, no session id) on the
  official Go SDK, port 8090, open `/healthz`, no auth. Two tools, both L1 (`_meta`
  `com.warehouse/authority: L1`, `readOnlyHint`, idempotent, closed-world):
  `get_return_authorization` and `list_return_authorizations`, over the same read use cases as
  the two REST `GET`s. One resource template
  `warehouse://customer-returns/return-authorizations/{authorizationId}` and one prompt,
  `review_return_authorization` (the operator SOP; it names tools and never calls them).
  Authorizing, labelling and cancelling stay REST-only.
- **A2A** ([service ADR 0009](https://github.com/IQVO/customer-returns/blob/develop/docs/adr/0009-a2a-inbound-adapter.md),
  authority per ADR 0011): `cmd/a2a`, JSON-RPC 2.0 over HTTP on the official A2A Go SDK
  (`a2a-go/v2`), port 8093, open `/healthz`, no auth. The agent card is at
  `/.well-known/agent-card.json` (name `customer-returns`, provider IQVO, JSON-RPC transport, no
  streaming). One skill, `get_return_authorization` ("Read one return authorization", tag
  `authority:L1`, one required argument `authorizationId`): a message-only agent, one request and
  one answer, nothing persisted. A2A is delegation only: facts still travel as CloudEvents on
  Kafka, and the skill never proxies another context's data.
- **Observability:** [service ADR 0008](https://github.com/IQVO/customer-returns/blob/develop/docs/adr/0008-fleet-observability-standard.md),
  *Adopt the fleet observability standard*. The Tier-2 business counter is
  `customer_returns.return.authorized` (unit `{return}`), with attribute `outcome` =
  `authorized` or `rejected`.

## Elsewhere

- The decision: [ADR 0012, customer returns is a bounded context](/network/adr/0012-customer-returns-is-a-bounded-context).
- The REST contract (as built, from the service repository):
  `network/apis/customer-returns/openapi.yaml`, rendered under the
  [API reference](/network/api-reference): five operations on
  `/return-authorizations`, plus liveness and readiness.
- The agent surfaces as built, MCP (service ADR 0006) and A2A (service ADR 0009), authority
  levels per ADR 0011: the MCP and A2A bullets under
  [Service and operations](#service-and-operations). Fleet level: the
  [Agentic Standard v2](/architecture/agentic-standard), the
  [Agent catalogue](/architecture/agent-catalogue) and [A2A agents](/architecture/a2a-agents).
- The two seams to `shipping-and-tracking` and `vendor-connectivity`:
  [Context Map](/network/contexts/customer-returns/context-map#the-two-returns-seams).
- Where the context sits among the network contexts: [Context Map](/network/strategic-design/context-map).
