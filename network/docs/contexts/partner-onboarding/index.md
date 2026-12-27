---
id: index
title: Partner Onboarding
sidebar_label: Partner Onboarding
description: "The Supporting partner-tier context where a company applies to work with the network and a partner manager decides."
---

# Partner Onboarding

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

<span className="badge-supporting">Supporting</span>

**Partner Onboarding** (`partner-onboarding`, code `PO`, tier `partner`) is the
step before an account exists. A company applies to work with the network as a
seller, a vendor or both; a network partner manager reviews the application and
approves or rejects it. The context creates no account and calls no neighbour:
it publishes what was decided, and
[`seller-inbound`](/network/contexts/seller-inbound) and
[`vendor-connectivity`](/network/contexts/vendor-connectivity) create their own
accounts from the approval.

## Pages

| Page | What it covers |
| --- | --- |
| [Business Context](/network/contexts/partner-onboarding/business-context) | The problem, the actors, the decisions, what is out of scope |
| [Ubiquitous Language](/network/contexts/partner-onboarding/ubiquitous-language) | Terms and code identifiers |
| [Core Domain Chart](/network/contexts/partner-onboarding/core-domain-chart) | Why this context is Supporting |
| [Bounded Context Canvas](/network/contexts/partner-onboarding/bounded-context-canvas) | Purpose, roles, inbound and outbound messages |
| [Context Map](/network/contexts/partner-onboarding/context-map) | The two consumers of the approval |
| [Aggregate Design Canvas](/network/contexts/partner-onboarding/aggregate-design-canvas) | `PartnerApplication` |
| [Domain Events](/network/contexts/partner-onboarding/domain-events) | Five published events, none consumed |
| [Domain Message Flow](/network/contexts/partner-onboarding/domain-message-flow) | Approval, rejection and withdrawal |
| [EventStorming](/network/contexts/partner-onboarding/eventstorming) | The process board with hotspots |
| [Use Cases](/network/contexts/partner-onboarding/use-cases) | One section per command, errors mapped to HTTP |
| [Class Diagram](/network/contexts/partner-onboarding/class-diagram) | Domain types and the hexagonal layout |
| [Entity Relationship](/network/contexts/partner-onboarding/entity-relationship) | The service's tables |
| [Sequence Diagrams](/network/contexts/partner-onboarding/sequence-diagrams) | Submit and approve at runtime |

## Service

- **Binary:** `cmd/api` only: REST, the transactional outbox relay and the
  idempotency-key purge. Postgres and Kafka are required; there is no in-memory
  mode.
- **REST:** seven operations on `/applications`
  ([API reference](/network/api-reference)), gateway prefix
  `/api/partner-onboarding`, no authentication.
- **Events:** `retailnetwork.partner-onboarding.events`.
- **Not built:** MCP server, A2A agent, console web remote and analytics read
  side ([service ADR 0001](https://github.com/IQVO/partner-onboarding/blob/develop/docs/adr/0001-partner-onboarding-context.md)).
- **Metric:** `partner_onboarding.application.transitions` with attribute
  `status`.
- **Service ADRs:** 0001 to 0004, indexed on the [ADR page](/network/adr).
