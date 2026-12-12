---
title: Agentic coordination model
sidebar_label: Agentic coordination model
description: "The fleet decision on how its agents cooperate: a supervisor over one specialist per bounded context, the generated agent catalogue as the capability graph an intent is resolved against, a control envelope on every goal, and what the Agent Router edge exposes by authority level."
---

# Agentic coordination model

Status: accepted, phased rollout. Date: 2026-12-05. Scope: the warehouse fleet and the retail network. Extends [Agentic Standard v2](agentic-standard.md) (AS-1, AS-6, AS-7, AS-8) and changes no transport, no domain or application layer and no endpoint.

Agentic Standard v2 governs each surface on its own: an authority level per tool and skill, attribution, a complete MCP surface, evaluation gates. It does not say how the agents cooperate. On 2026-12-05 the [agent catalogue](agent-catalogue.md) holds 47 contexts with an MCP server, 44 with an A2A agent and one client, the warehouse-ops-agent, which is already a topology. This decision names that topology, gives it a routing table and bounds what a goal may do.

## Decision

1. **Supervisor over specialists.** The warehouse-ops-agent is the only agent that pursues a goal across contexts. Every bounded context's agent is a specialist: it answers about its own context and never pursues another context's goal. Delegation nests once (fulfillment-execution to wes-work-planning); a third hop is refused.
2. **The catalogue is the capability graph.** `agent-capability-graph.json`, generated with the agent catalogue from the same pinned sources, holds one route per tool and skill: owning context, surface, intent (action and resource), authority level and the confirmation it requires. An intent is resolved against the graph before any call. An intent with no route, or one owned by several contexts when the goal names no owner, is rejected and never forwarded.
3. **Every goal runs under a control envelope.** A goal carries a goal id, a hop count, a deadline and a tool-call budget in message metadata; the client that delegates enforces them and the spans of the goal record them.
4. **The edge exposes less than the cluster.** Through the Agent Router, L1 and L2 surfaces are reachable by any client; an L3 or L4 surface is reachable from outside the cluster only where the owning context's ADR names that tool for the edge. Inside the cluster nothing changes: the human confirmation stays in the client (AS-1).

Not adopted here, for the reasons the standard records: swarm, blackboard and negotiation topologies (they need shared state or a negotiation substrate, and the fleet keeps database-per-context and events-for-facts), agents that call each other freely (the A2A client rule stays: rare and deliberate), and any new authentication (the 2026-09-11 revert stands).

## Roles

| Role | Who | May | May not |
|---|---|---|---|
| Supervisor | warehouse-ops-agent | read every L1 surface, ask every L2 surface for a proposal, delegate one L3 move after a human approval through an act slice | change state itself, hold state, delegate without a goal id |
| Specialist | a context's A2A agent and MCP server | answer within its context; a write skill runs the same use case as REST | call another specialist on its own initiative, widen its surface |
| Nested delegate | fulfillment-execution delegating to wes-work-planning | finish the delegated task, or answer rejected or failed | delegate again, take over the goal |
| Edge | the Agent Router (warehouse-infra ADR 0013, 0014, 0015) | route, time out, limit and refuse by route | confirm anything |

## Capability graph

The graph is built offline, like the catalogue: MCP tools from each repository's pinned tool registry on `develop` (the JSON `tools/list` dump `tool_registry.golden.json` when present, else the TSV `tool_registry.golden`), A2A skills from the card index overlaid by the tags each context declares on `develop` (its pinned `agent_card.golden.json`, else the skill literals of its `Card()` source), so a level tagged on `develop` reaches the graph before the live card is redeployed. Each route carries `context`, `surface` (`mcp` or `a2a`), `name`, `action`, `resource`, `authority`, `changesState` and `confirmation`. The fleet names tools verb first, so `action` is the first word of the name and `resource` the rest: `request_move` is the intent (request, move). `confirmation` is `none` for L1 and L2, `human` for L3, `envelope` for L4 and `unclassified` for a surface that still lacks its level (AS-1); the supervisor routes no unclassified surface.

Fourteen intents are owned by more than one context on 2026-12-06, for example (get, product) by product-discovery, product-master and storefront-bff, and (check, availability) by inventory-storage and offer-availability. The graph lists them and the catalogue page shows the list. The supervisor resolves such an intent only when the goal names the owning context and rejects it otherwise. A new tool whose name collides with another context's intent appears on that list, which is the review moment for the name.

Consumers: the supervisor in the cluster (it reaches the servers through the Service DNS, not through the gateway) and the edge policy. `scripts/agent-catalogue.py --check-page` fails when the graph, the page and the registry disagree.

## Control envelope

| Limit | Initial value | Enforced by | Recorded as |
|---|---|---|---|
| Delegation hops per goal | 2 | every A2A client, from the hop count in the message metadata | `warehouse.goal.id` and `warehouse.goal.hop` on every span of the goal |
| Deadline | 5 minutes per goal; each delegation carries the time left | the delegating client; a delegate that cannot finish in time answers rejected or failed | the span's duration against the deadline |
| Tool calls per goal | 12 | the supervisor | `warehouse.goal.tool_calls` |
| Peer circuit breaker | open after 3 consecutive failures in 60 seconds, half-open after 30 seconds | the delegating client | `warehouse.peer.circuit` on the refused span |
| Repeat guard | never the same skill with the same arguments to the same peer twice in a goal | the supervisor | the refused call is logged, not made |

The initial values are policy defaults. A behaviour's release card (AS-8) may tighten them; loosening one needs an ADR in the context that owns the behaviour. The envelope lives in message metadata, never in a skill argument: skills reject unknown arguments (the A2A fleet rule) and that stays true. Idempotency keys on every write are unchanged.

## Edge exposure

| Authority | In the cluster | Through the Agent Router |
|---|---|---|
| L1, L2 | any agent | any client |
| L3 | the supervisor, after the human confirmation | only a tool the owning context's ADR names for the edge; none is named today |
| L4 | only where an ADR grants the envelope | never |

Until the Agent Router policy is verified against a live route (phase 3 below) this table is a documented intent, not a control: today the edge forwards every surface its route carries.

The mechanism is fixed (2026-12-05): one `MCPRoute` per context (`aigateway.envoyproxy.io/v1alpha1`, pinned chart `ai-gateway-crds-helm` 1.3.0) on the `agent-router` Gateway, public path unchanged, with a `toolSelector.include` of exactly the routes that need no confirmation. The catalogue generator emits that list as `agent-edge-policy.json`; applying the routes per context and proving them with the conformance probe are the remaining steps.

## Rollout

| Phase | Content | Done when |
|---|---|---|
| 0 | this decision; the catalogue generator emits the capability graph and the catalogue page lists the ambiguous intents | the catalogue check covers the graph (this page's pull request) |
| 1 | the supervisor loads the graph and resolves every intent through it | a fitness test proves an intent with no route is rejected and never forwarded |
| 2 | the control envelope in the supervisor and its A2A clients; the envelope paragraph added to the fleet rule `a2a.md` and synced to every repository | each limit fails its test once when broken; the fleet drift gate is green again |
| 3 | edge exposure by authority on the Agent Router | a probe shows an L3 tool refused at the edge and reachable in the cluster |
| 4 | release card version 1 for the labor act slice and the daily brief, with the envelope metrics | the card runs in CI |

Phase 2 edits a canonical fleet rule set that every repository's drift check reads from this site, so it starts only as its own wave, with the template sync, never as part of a documentation refresh.

## Fleet rule text (lands with phase 2)

The paragraph to add to `agents/fleet/a2a.md`:

> Control envelope (Agentic coordination model): a goal carries a goal id, a hop count, a deadline and a tool-call budget in message metadata, never as a skill argument. At most two delegation hops per goal; a delegate that cannot finish within the deadline answers rejected or failed, never overruns. An A2A client opens a peer circuit breaker after three consecutive failures in sixty seconds and half-opens it after thirty, and never repeats the same skill with the same arguments to the same peer within a goal. Every span of the goal carries `warehouse.goal.id` and `warehouse.goal.hop`. The initial values are policy defaults; a behaviour's release card may tighten them.

## References

- [Agentic Standard v2](agentic-standard.md): authority levels, AS-6 catalogue, AS-7 telemetry, AS-8 earned authority
- warehouse-infra ADR 0013 (Agent Router platform component), ADR 0014 (A2A through the Agent Router), ADR 0015 (MCP through the Agent Router)
- OpenTelemetry GenAI agent spans: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
