---
id: ai-incident-runbook
title: "AI incident runbook: the model-backed paths"
sidebar_label: Incident runbook (AI paths)
description: "What to do when the shopping assistant or the ops agent reasoner stops using the model, spends too much, or misbehaves: the alerts, the checks in order, the kill switches, key rotation and rollback."
---

# AI incident runbook: the model-backed paths

The fleet has two model-backed paths:

| Path | Context | What the model does | Deterministic arbiter |
| --- | --- | --- | --- |
| Shopping assistant, `POST /api/storefront/assistant/turns` | storefront-bff (ADR 0010), drawer in storefront-web | answers shoppers with L1/L2 tools; proposes cart lines the shopper clicks | a deterministic responder (catalogue search over the last message) |
| Reasoner, `/flow-balance/{pathId}` and `/daily-brief` | warehouse-ops-agent (ADR 0004) | proposes a plan with read-only tools | the deterministic policy; `LLM_MODE` decides whether a valid plan may replace it |

Both answer **200 even when the model is down**: the arbiter takes over. A dead model path is visible only in
the fallback share, the reason on the fallback log line and the alerts below. The accepted risks behind this
design are in the [AI risk register](../architecture/ai-risk-register.md).

## Alerts

| Alert | Fires when | First check |
| --- | --- | --- |
| `StorefrontAssistantFallbackHigh` | more than 50% of assistant turns over 15 minutes were answered deterministically (at least 3 turns), for 15 minutes | step 1, then the `reason` on the log line |
| `OpsAgentReasonerFallbackHigh` | more than 50% of arbitrations over 30 minutes returned `source=fallback` (at least 3), for 15 minutes | step 1, then the reasoner's log lines |

Both live in the generated rule group `warehouse-agent-operations` (warehouse-infra
`scripts/gen-context-dashboards.py`). Alertmanager has no receiver: read firing alerts on Prometheus `/alerts`
or Alertmanager `/api/v2/alerts` (see the [alert catalogue](alert-catalogue.md)).

## Checks, in order

1. **Is the provider key valid?** A rejected key is the most common cause and no code change fixes it. Probe it
   without printing it or spending tokens:

   ```sh
   umask 077
   printf 'x-api-key: %s\n' "$(kubectl -n warehouse-systems get secret storefront-bff-anthropic \
     -o jsonpath='{.data.ANTHROPIC_API_KEY}' | base64 -d)" > /tmp/ak.hdr
   curl -s -o /tmp/models.json -w '%{http_code}\n' -H @/tmp/ak.hdr \
     -H 'anthropic-version: 2023-06-01' https://api.anthropic.com/v1/models
   rm -f /tmp/ak.hdr
   ```

   `200` = the key works; `401` = replace the key (below). Both Secrets (`storefront-bff-anthropic`,
   `warehouse-ops-agent-anthropic`) are created from the same Terraform variable, so one bad key breaks both paths.
2. **What does the log say?** storefront-bff writes one WARN line per fallback turn,
   `assistant model unavailable; answered deterministically`, with `turn_id`, `reason`, `tool_calls` and
   `trace_id`, never the message text. warehouse-ops-agent logs `llm reasoner configured` at boot (mode,
   model, tools) and one line per fallback arbitration with its reason. In Grafana Explore (Loki):
   `{app="storefront-bff"} |= "answered deterministically"`.
3. **Which reason dominates?** `storefront_bff_assistant_turns_total` by `source` and `reason`, and
   `ops_agent_llm_arbitrations_total` by `source`. A timeout reason points at latency (check
   `gen_ai_client_operation_duration_seconds`); an open breaker means repeated failures; a budget reason means the
   daily token budget is spent (step 4).
4. **Is the spend normal?** `gen_ai_client_token_usage` by service, model and token type, and the BFF's
   tokens-spent-today against its budget. A sudden rise with no matching rise in turns suggests a prompt or
   tool loop; a rise in turns from one client suggests abuse, which the rate limits should already refuse (429).
5. **Is the model misbehaving rather than failing?** Plans out of vocabulary, unknown tools or refused tool calls
   show in the reasoner's tool-call log (`llm.tool_call`, arguments hashed) and in the turn's trace. Compare with
   the last nightly model evaluation in each repository's `model-evals` workflow.

## Kill switches

Each path can be put on its deterministic arbiter alone. ArgoCD reads warehouse-infra's `helm-values` from
`develop`, so the switch is a values pull request: merging it is the deploy.

| Path | Value in warehouse-infra | Off state |
| --- | --- | --- |
| Shopping assistant | `helm-values/storefront-bff.yaml` `assistant.mode` | `deterministic` |
| Reasoner | `helm-values/warehouse-ops-agent.yaml` `llm.mode` | `off` |

Neither switch needs a new image or touches data. Shoppers keep the assistant in basic search mode; operators
keep the deterministic decisions. Switch back the same way.

## Replacing the provider key

1. Put the new key in warehouse-infra's git-ignored `terraform/terraform.tfvars` (`anthropic_api_key`), or
   export `TF_VAR_anthropic_api_key`. Never commit it.
2. Plan and apply the `20-apps` layer (`scripts/tf.sh`): it rewrites both Secrets.
3. Restart both Deployments so the pods read the new value:
   `kubectl -n warehouse-systems rollout restart deploy/storefront-bff deploy/warehouse-ops-agent`.
4. Re-run check 1, then send one assistant turn and confirm `source: model` in the answer.

## Rollback of a model or prompt change

The model name and the prompts ship in the service image. Roll back by pinning the previous release tag in
warehouse-infra (`scripts/k3s-pin-images.sh`), or set the model explicitly through the chart value
(`assistant.llm.model` in storefront-bff, `llm.model` in warehouse-ops-agent) to the last model that passed the
nightly evaluation.

## After the incident

Record what happened in the owning repository's runbook or `INCIDENTS.md`, and add the failing case to that
repository's evaluation set (`evals/cases/`) so the nightly model evaluation catches it next time.
