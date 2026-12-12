---
title: AI risk register
sidebar_label: AI risk register
description: "The accepted risks of the fleet's model-backed paths and agent surfaces, the compensating controls for each, and the conditions that end the acceptance. Starts with the decision to keep every REST, MCP and A2A surface unauthenticated."
---

# AI risk register

Status: accepted. Date: 2026-12-06. Scope: the two model-backed paths (the storefront shopping assistant in
storefront-bff and the reasoner in warehouse-ops-agent) and every MCP server and A2A agent in the
[agent catalogue](agent-catalogue.md).

This page records risks the fleet carries **on purpose**: what the risk is, why it is accepted, which controls
compensate, and what ends the acceptance. A risk that is not accepted is a defect and belongs in the owning
context's backlog, not here. Each row names the published practice it departs from, so a reader can weigh the
decision against the source.

## R1: no authentication on REST, MCP and A2A surfaces

| | |
|---|---|
| Decision | Every REST endpoint, MCP server and A2A agent answers unauthenticated callers. Authentication was built and reverted fleet-wide on 2026-09-11; re-adopting it is a separate decision with its own ADR. |
| Departs from | The A2A specification ("MUST authenticate every incoming request", "MUST implement authorization checks on every" operation), the MCP authorization and security best-practice pages (audience-bound tokens, scope minimisation), and OWASP's agentic threat ASI03 (identity and privilege abuse). |
| Why accepted | The fleet runs on a private study cluster with no external users or real data. Every surface is reachable only through the workstation's port-forwards (`scripts/k3s-edges.sh` in warehouse-infra) or from inside the cluster. |
| Exposure | Any caller who reaches an edge can invoke any tool or skill the edge forwards, including L3 writes, and can drive paid model inference through the shopping assistant. |
| Compensating controls | 1. Authority levels on every tool and skill ([Agentic Standard v2](agentic-standard.md), AS-1), with human confirmation for L3 in the client. 2. The model-backed paths are offered only L1/L2 tools: the reasoner's allow-list is held to the capability graph, and the assistant's tool set is pinned to the L1/L2 subset of its golden. A cart change is a proposal the shopper clicks. 3. Control envelope on every goal (hops, deadline, tool-call budget, repeat guard; [coordination model](agentic-coordination.md)). 4. Rate limits on the assistant routes: a per-client limit inside storefront-bff (shopper traffic reaches it from storefront-web without passing Kong) and a Kong `rate-limiting` plugin on the direct route. 5. A daily token budget in storefront-bff; past it the assistant answers deterministically. 6. Alerts on the fallback share of both model paths ([AI incident runbook](../fleet-operations/ai-incident-runbook.md)). 7. Edge exposure by authority on the Agent Router (coordination model, phase 3): until the MCPRoute tool filter is applied, the edge forwards every surface, which this row accepts. |
| Ends when | Any one of: a surface is exposed beyond the workstation (a public ingress, a VPN shared with others); real personal or payment data enters the cluster; a model-backed path gains an L3 tool without a human in the loop. Then authentication is re-adopted by ADR before that change ships. |
| Owner | The fleet owner. Reviewed whenever an edge or the authority of a tool changes. |

## R2: a hosted model on two request paths

| | |
|---|---|
| Decision | The shopping assistant and the ops agent reasoner call a hosted model (Anthropic Messages API) on the request path, behind a timeout and a breaker. |
| Departs from | Nothing by itself; NIST AI RMF Manage 2.4 asks for mechanisms "to supersede, disengage, or deactivate AI systems", and OWASP LLM10 asks for bounds on consumption. |
| Why accepted | Both paths are decision support, not operational hot paths, and both keep a deterministic answer as the arbiter: the reasoner's deterministic policy decides unless a valid plan arrives in time (warehouse-ops-agent ADR 0004), and the assistant falls back to a deterministic responder on any model failure (storefront-bff ADR 0010). |
| Exposure | A dead model path is invisible to the user, because every turn still answers 200. On 2026-12-06 every assistant turn had been answered deterministically for hours (invalid key) before anyone noticed. |
| Compensating controls | Fallback-share alerts, GenAI token and duration metrics, the daily token budget, a kill switch per path (runbook), and nightly model evaluations once the provider key is valid. |
| Ends when | A path makes a state change from a model answer without a human click, or a path stops having a deterministic arbiter. |

## R3: shopper transcripts are not stored

| | |
|---|---|
| Decision | The assistant is stateless: the browser keeps the transcript in session storage and the BFF logs no message text. Feedback is a rating and a reason from a fixed list, joined to the turn by its id; free text is not accepted. |
| Departs from | The evaluation practice of collecting production traces for error analysis (Shankar and Husain, *Evals for AI Engineers*, ch. 3; Huyen, *AI Engineering*, ch. 10). |
| Why accepted | No consent flow and no retention policy exist for shopper text, and the fleet stores no personal data. |
| Compensating controls | Turn-level telemetry (source, fallback reason, tool calls, tokens) and feedback counts; the offline evaluation set is written by hand from failure classes seen in that telemetry. |
| Ends when | A consent and retention policy is decided; then opt-in transcript capture follows the OpenTelemetry GenAI rule that content capture is off by default. |

## References

- [Agentic Standard v2](agentic-standard.md) and [Agentic coordination model](agentic-coordination.md)
- [AI incident runbook](../fleet-operations/ai-incident-runbook.md)
- NIST AI RMF core: https://airc.nist.gov/airmf-resources/airmf/5-sec-core/
- OWASP Top 10 for LLM Applications 2025, LLM06 and LLM10: https://genai.owasp.org/llmrisk/llm062025-excessive-agency/ and https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
- A2A specification, security: https://a2a-protocol.org/latest/specification/
- MCP security best practices: https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices
