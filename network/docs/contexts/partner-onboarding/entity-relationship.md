---
id: entity-relationship
title: Entity Relationship
sidebar_label: Entity Relationship
description: "The tables of Partner Onboarding's own database."
---

# Entity Relationship

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

From migration `0001_partner_onboarding_schema`.

```mermaid
erDiagram
    partner_applications {
        text application_id PK
        text partner_id "unique while open or approved"
        text legal_name
        text contact_name "fictional study data"
        text contact_email "fictional study data"
        text country_code
        text_array lanes
        int ack_window_minutes "with VENDOR only"
        text agreement_version
        text status
        text decision_reason "REJECTED only"
        timestamptz submitted_at
        timestamptz decided_at "APPROVED or REJECTED"
        bigint version
    }
    idempotency_keys {
        text key PK
        text request_hash
        int status
        bytea body
        timestamptz created_at
    }
    outbox_events {
        bigserial id PK
        text event_id "unique"
        text topic
        text event_type
        text subject
        bytea value
        timestamptz published_at
        int attempts
    }
```

There is no inbox table: the context consumes nothing. No table refers to
another context's data.
