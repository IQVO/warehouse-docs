---
id: index
title: Architecture Decisions
sidebar_label: ADR index
description: "Every ADR of the nine storefront repos (six context services, storefront-bff, storefront-web, payment-provider-simulator), with the Status line copied from each ADR body and a link to the ADR on develop."
slug: /adr
---

# Architecture Decisions

The storefront section holds no ADRs of its own: each decision lives in the repo
that made it. This index lists every ADR on `develop` of the nine storefront repos
(83 ADRs), with the **Status** copied from the ADR body (first sentence) and
a link to the file. ADR bodies are immutable; read them in their repo.

Per repo: `pricing` 11, `product-content` 9, `product-discovery` 9, `shopping-cart` 11, `checkout` 11, `customer-payments` 8, `storefront-bff` 9, `storefront-web` 8, `payment-provider-simulator` 7.

## pricing

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/pricing/blob/develop/docs/adr/0001-pricing-bounded-context.md) | Pricing is a bounded context of the storefront domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/pricing/blob/develop/docs/adr/0002-pricing-assumptions.md) | Assumptions where the model is silent or ambiguous | Accepted (2026-10-25). |
| [0003](https://github.com/IQVO/pricing/blob/develop/docs/adr/0003-consumed-contracts-and-local-read-model.md) | Consumed contracts and the local CatalogItemView | Accepted (2026-10-25). |
| [0004](https://github.com/IQVO/pricing/blob/develop/docs/adr/0004-cloudevents-envelope-and-type-catalogue.md) | CloudEvents envelope and type catalogue | Accepted (2026-10-25). |
| [0005](https://github.com/IQVO/pricing/blob/develop/docs/adr/0005-fleet-observability-standard.md) | Adopt the fleet observability standard (logs, metrics, traces) | Accepted (2026-10-26). |
| [0006](https://github.com/IQVO/pricing/blob/develop/docs/adr/0006-dataschema-stream-segment-names-the-actual-stream.md) | The dataschema stream segment names the actual stream | Accepted (2026-10-27). |
| [0007](https://github.com/IQVO/pricing/blob/develop/docs/adr/0007-a2a-inbound-adapter.md) | A2A inbound adapter | Accepted (2026-10-30). |
| [0008](https://github.com/IQVO/pricing/blob/develop/docs/adr/0008-adopt-the-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted (2026-11-01). |
| [0009](https://github.com/IQVO/pricing/blob/develop/docs/adr/0009-read-only-mcp-server.md) | A read-only MCP server with authority levels and a complete surface | Accepted (2026-11-14). |
| [0010](https://github.com/IQVO/pricing/blob/develop/docs/adr/0010-accept-the-consolidated-tier-as-a-free-tier.md) | Accept the CONSOLIDATED delivery tier as a free tier | Accepted (2026-11-18). |
| [0011](https://github.com/IQVO/pricing/blob/develop/docs/adr/0011-every-problem-type-has-a-replay-class.md) | Every problem type has a replay class; a retryable refusal is not stored | Accepted (2026-11-20). |

## product-content

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/product-content/blob/develop/docs/adr/0001-product-content-bounded-context.md) | Product Content is a bounded context of the storefront domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/product-content/blob/develop/docs/adr/0002-product-content-assumptions.md) | Aggregates, invariants and assumptions | Accepted (2026-10-25). |
| [0003](https://github.com/IQVO/product-content/blob/develop/docs/adr/0003-consumed-contracts-and-local-read-model.md) | Consumed contracts and the local CatalogItemView | Accepted (2026-10-25). |
| [0004](https://github.com/IQVO/product-content/blob/develop/docs/adr/0004-cloudevents-envelope-and-type-catalogue.md) | CloudEvents envelope and type catalogue | Accepted (2026-10-25). |
| [0005](https://github.com/IQVO/product-content/blob/develop/docs/adr/0005-fleet-observability-standard.md) | Adopt the fleet observability standard (logs, metrics, traces) | Accepted (2026-10-26). |
| [0006](https://github.com/IQVO/product-content/blob/develop/docs/adr/0006-a2a-inbound-adapter.md) | A2A inbound adapter | Accepted (2026-10-30). |
| [0007](https://github.com/IQVO/product-content/blob/develop/docs/adr/0007-adopt-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted (2026-11-01). |
| [0008](https://github.com/IQVO/product-content/blob/develop/docs/adr/0008-read-only-mcp-server.md) | A read-only MCP server | Accepted (2026-11-14). |
| [0009](https://github.com/IQVO/product-content/blob/develop/docs/adr/0009-every-problem-type-has-a-replay-class.md) | Every problem type has a replay class; a RETRYABLE refusal is not stored | Accepted (2026-11-20). |

## product-discovery

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0001-product-discovery-bounded-context.md) | Product Discovery is a bounded context of the storefront domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0002-product-discovery-assumptions.md) | Projections, no aggregates, and assumptions | Accepted (2026-10-25). |
| [0003](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0003-consumed-contracts-and-rebuild.md) | Consumed contracts, per-key guards and the snapshot rebuild | Accepted (2026-10-25). |
| [0004](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0004-cloudevents-envelope-and-type-catalogue.md) | CloudEvents envelope and type catalogue | Accepted (2026-10-25). |
| [0005](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0005-fleet-observability-standard.md) | Adopt the fleet observability standard (logs, metrics, traces) | Accepted (2026-10-26). |
| [0006](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0006-rebuild-as-default-off-helm-job.md) | The rebuild binary ships as an optional, default-off Helm Job | Accepted (2026-10-27). |
| [0007](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0007-a2a-inbound-adapter.md) | A2A inbound adapter | Accepted (2026-10-30). |
| [0008](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0008-adopt-the-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted (2026-11-01). |
| [0009](https://github.com/IQVO/product-discovery/blob/develop/docs/adr/0009-read-only-mcp-server.md) | a read-only MCP server | Accepted (2026-11-14). |

## shopping-cart

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0001-shopping-cart-bounded-context.md) | Shopping Cart is a bounded context of the storefront domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0002-shopping-cart-assumptions.md) | Aggregates, invariants and assumptions | Accepted (2026-10-25). |
| [0003](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0003-consumed-contracts-and-local-read-model.md) | Consumed contracts and the local read models | Accepted (2026-10-25). |
| [0004](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0004-cloudevents-envelope-and-type-catalogue.md) | CloudEvents envelope and type catalogue | Accepted (2026-10-25). |
| [0005](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0005-fleet-observability-standard.md) | Adopt the fleet observability standard (logs, metrics, traces) | Accepted (2026-10-26). |
| [0006](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0006-a2a-inbound-adapter.md) | A2A inbound adapter (read-only agent) | Accepted (2026-10-30). |
| [0007](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0007-delivery-dates-in-the-destinations-local-calendar.md) | Delivery dates are days of the destination's local calendar | Accepted (2026-10-30). |
| [0008](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0008-adopt-the-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted (2026-11-01). |
| [0009](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0009-read-only-mcp-server.md) | A read-only MCP server (authority L1, complete surface) | Accepted (2026-11-14). |
| [0010](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0010-accept-the-consolidated-tier-and-the-capacity-band.md) | Accept delivery-promise's CONSOLIDATED tier and carry the capacity band | Accepted (2026-11-18). |
| [0011](https://github.com/IQVO/shopping-cart/blob/develop/docs/adr/0011-every-problem-type-has-a-replay-class.md) | Every problem type has a replay class; a retryable refusal is not stored | Accepted (2026-11-20). |

## checkout

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/checkout/blob/develop/docs/adr/0001-checkout-bounded-context.md) | Checkout is a bounded context of the storefront domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/checkout/blob/develop/docs/adr/0002-checkout-assumptions.md) | Aggregate, invariants and assumptions | Accepted (2026-10-25). |
| [0003](https://github.com/IQVO/checkout/blob/develop/docs/adr/0003-synchronous-contracts-and-the-anti-corruption-layer.md) | Synchronous contracts and the Anti-Corruption Layer | Accepted (2026-10-25). |
| [0004](https://github.com/IQVO/checkout/blob/develop/docs/adr/0004-cloudevents-envelope-and-type-catalogue.md) | CloudEvents envelope and type catalogue | Accepted (2026-10-25). |
| [0005](https://github.com/IQVO/checkout/blob/develop/docs/adr/0005-mcp-server.md) | A read-only MCP server | Accepted (2026-10-25). |
| [0006](https://github.com/IQVO/checkout/blob/develop/docs/adr/0006-fleet-observability-standard.md) | Adopt the fleet observability standard (logs, metrics, traces) | Accepted (2026-10-26). |
| [0007](https://github.com/IQVO/checkout/blob/develop/docs/adr/0007-a2a-inbound-adapter.md) | A2A inbound adapter | Accepted (2026-10-30). |
| [0008](https://github.com/IQVO/checkout/blob/develop/docs/adr/0008-requoted-dates-in-the-destination-time-zone.md) | Requoted delivery dates in the destination's time zone | Accepted (2026-10-30). |
| [0009](https://github.com/IQVO/checkout/blob/develop/docs/adr/0009-adopt-the-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted (2026-11-01). |
| [0010](https://github.com/IQVO/checkout/blob/develop/docs/adr/0010-accept-the-consolidated-tier-and-the-capacity-band.md) | Accept delivery-promise's CONSOLIDATED tier and carry the capacity band | Accepted (2026-11-18). |
| [0011](https://github.com/IQVO/checkout/blob/develop/docs/adr/0011-every-problem-type-has-a-replay-class.md) | Every problem type has a replay class; a retryable refusal is not stored | Accepted (2026-11-19). |

## customer-payments

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/customer-payments/blob/develop/docs/adr/0001-customer-payments-bounded-context.md) | Customer Payments is a bounded context of the storefront domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/customer-payments/blob/develop/docs/adr/0002-customer-payments-assumptions.md) | customer-payments assumptions | Accepted (2026-10-25). |
| [0003](https://github.com/IQVO/customer-payments/blob/develop/docs/adr/0003-cloudevents-envelope-and-type-catalogue.md) | CloudEvents envelope and type catalogue | Accepted (2026-10-25). |
| [0004](https://github.com/IQVO/customer-payments/blob/develop/docs/adr/0004-fleet-observability-standard.md) | Adopt the fleet observability standard (logs, metrics, traces) | Accepted (2026-10-26). |
| [0005](https://github.com/IQVO/customer-payments/blob/develop/docs/adr/0005-a2a-inbound-adapter.md) | A2A inbound adapter | Accepted (2026-10-30). |
| [0006](https://github.com/IQVO/customer-payments/blob/develop/docs/adr/0006-adopt-the-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted (2026-11-01). |
| [0007](https://github.com/IQVO/customer-payments/blob/develop/docs/adr/0007-agent-authority-levels-and-complete-mcp-surface.md) | Agent authority levels and complete MCP surface | Accepted (2026-11-02). |
| [0008](https://github.com/IQVO/customer-payments/blob/develop/docs/adr/0008-every-problem-type-has-a-replay-class.md) | Every problem type has a replay class; a retryable refusal is not stored | Accepted (2026-11-19). |

## storefront-bff

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0001-storefront-bff-bounded-context.md) | Storefront BFF is a bounded context of the storefront domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0002-storefront-bff-assumptions.md) | Storefront BFF design assumptions | Accepted. |
| [0003](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0003-fleet-observability-standard.md) | Adopt the fleet observability standard (logs, metrics, traces) | Accepted (2026-10-29). |
| [0004](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0004-bff-relays-the-category-tree.md) | The BFF relays the category tree | Accepted (2026-10-29). |
| [0005](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0005-delivery-dates-carry-the-window-time-zone.md) | Delivery dates carry the window's time zone | Accepted (2026-10-30). |
| [0006](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0006-adopt-the-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted (2026-11-01). |
| [0007](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0007-batch-delivery-estimates-capacity-band-and-consolidated-tier.md) | Batch delivery estimates, the capacity band and the CONSOLIDATED tier | Accepted (2026-11-18). |
| [0008](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0008-mcp-surface.md) | A shopper-shaped MCP surface that hands the purchase to the shopper | Accepted (2026-12-02). |
| [0009](https://github.com/IQVO/storefront-bff/blob/develop/docs/adr/0009-a2a-agent.md) | An A2A agent with two goal-shaped skills, and a reorder suggestion on the MCP surface | Accepted (2026-12-02). |

## storefront-web

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/storefront-web/blob/develop/docs/adr/0001-react-router-7-framework-ssr.md) | React Router 7 framework mode with SSR on Node | Accepted. |
| [0002](https://github.com/IQVO/storefront-web/blob/develop/docs/adr/0002-bff-only-and-state-cookie.md) | The web app talks only to the BFF and never invents ids | Accepted. |
| [0003](https://github.com/IQVO/storefront-web/blob/develop/docs/adr/0003-strict-csp.md) | Strict Content-Security-Policy | Accepted. |
| [0004](https://github.com/IQVO/storefront-web/blob/develop/docs/adr/0004-simulated-payment-fields.md) | Simulated hosted payment fields | Accepted. |
| [0005](https://github.com/IQVO/storefront-web/blob/develop/docs/adr/0005-ci-sensors-and-stub-bff.md) | CI sensors and the stub BFF | Accepted. |
| [0006](https://github.com/IQVO/storefront-web/blob/develop/docs/adr/0006-promise-windows-in-the-destination-time-zone.md) | Promise windows are shown in the destination's time zone | Accepted. |
| [0007](https://github.com/IQVO/storefront-web/blob/develop/docs/adr/0007-adopt-the-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted. |
| [0008](https://github.com/IQVO/storefront-web/blob/develop/docs/adr/0008-cart-id-query-parameter.md) | `/cart` and `/checkout` accept a `cartId` query parameter | Accepted. |

## payment-provider-simulator

| ADR | Title | Status |
| --- | --- | --- |
| [0001](https://github.com/IQVO/payment-provider-simulator/blob/develop/docs/adr/0001-payment-provider-simulator-bounded-context.md) | Payment Provider Simulator is a bounded context of the storefront domain | Accepted (bootstrap). |
| [0002](https://github.com/IQVO/payment-provider-simulator/blob/develop/docs/adr/0002-payment-provider-simulator-assumptions.md) | Payment Provider Simulator assumptions | Accepted. |
| [0003](https://github.com/IQVO/payment-provider-simulator/blob/develop/docs/adr/0003-fleet-observability-standard.md) | Adopt the fleet observability standard (logs, metrics, traces) | Accepted (2026-10-29). |
| [0004](https://github.com/IQVO/payment-provider-simulator/blob/develop/docs/adr/0004-adopt-the-fleet-rest-api-guideline.md) | Adopt the fleet REST API guideline | Accepted (2026-11-01). |
| [0005](https://github.com/IQVO/payment-provider-simulator/blob/develop/docs/adr/0005-every-problem-type-has-a-replay-class.md) | Every problem type has a replay class | Accepted (2026-11-21). |
| [0006](https://github.com/IQVO/payment-provider-simulator/blob/develop/docs/adr/0006-mcp-surface-for-test-agents.md) | An MCP surface for test agents | Accepted (2026-12-02). |
| [0007](https://github.com/IQVO/payment-provider-simulator/blob/develop/docs/adr/0007-delegated-test-tokens-and-two-more-scenarios.md) | Delegated test tokens with limits, and two more deterministic scenarios | Accepted (2026-12-02). |

Two template artefacts worth knowing when you read them: `storefront-bff` ADR 0001 and
`payment-provider-simulator` ADR 0001 carry the harness title "... is a bounded context of the
storefront domain", while the model and ADR 0002 of each treat them as an edge and a stand-in
with no domain model (see [Edge and supporting components](/storefront/components)). The
`storefront-web` ADRs cite a campaign plan as design source; that plan is not published.
