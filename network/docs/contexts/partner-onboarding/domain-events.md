---
id: domain-events
title: Domain Events
sidebar_label: Domain Events
description: "The five events Partner Onboarding publishes, with full CloudEvents types and payloads."
---

# Domain Events

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

## Envelope

| Attribute | Value |
| --- | --- |
| `specversion` | `1.0` |
| `source` | `/retailnetwork/partner-onboarding` |
| `type` | `com.retailnetwork.partner.partner-onboarding.partnerapplication.<EventName>` |
| `subject` and Kafka key | the `applicationId` |
| `dataschema` | `urn:retailnetwork:partner-onboarding:events:<EventName>:v1` |
| `datacontenttype` | `application/json` |
| Topic | `retailnetwork.partner-onboarding.events` |

Events leave through a transactional outbox; delivery is at least once and a
consumer dedupes on `id`. There is no analytics topic.

## Published

| Event | Data | Consumers |
| --- | --- | --- |
| `PartnerApplicationSubmitted` | `applicationId`, `partnerId`, `lanes`, `submittedAt` | none |
| `PartnerApplicationReviewStarted` | `applicationId`, `partnerId`, `startedAt` | none |
| `PartnerApplicationApproved` | `applicationId`, `partnerId`, `legalName`, `lanes`, `ackWindowMinutes` (only with `VENDOR`), `approvedAt` | `seller-inbound`, `vendor-connectivity` |
| `PartnerApplicationRejected` | `applicationId`, `partnerId`, `reason` (free text), `rejectedAt` | none |
| `PartnerApplicationWithdrawn` | `applicationId`, `partnerId`, `withdrawnAt` | none |

No event carries contact data.

### Example

```json
{
  "specversion": "1.0",
  "id": "6f1c2b7e-4c3a-4a1d-9f0b-6c2b8a7d1e33",
  "source": "/retailnetwork/partner-onboarding",
  "type": "com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationApproved",
  "subject": "app-7f3c",
  "time": "2026-12-27T14:00:00Z",
  "datacontenttype": "application/json",
  "dataschema": "urn:retailnetwork:partner-onboarding:events:PartnerApplicationApproved:v1",
  "data": {
    "applicationId": "app-7f3c",
    "partnerId": "blue-heron",
    "legalName": "Blue Heron Supplies",
    "lanes": ["SELLER", "VENDOR"],
    "ackWindowMinutes": 240,
    "approvedAt": "2026-12-27T14:00:00Z"
  }
}
```

## Consumed

None.
