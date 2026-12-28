---
id: context-map
title: Context Map
sidebar_label: Context Map
description: "Partner Onboarding's slice of the context map: two downstream conformists on one approval fact."
---

# Context Map

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

This is **partner-onboarding's slice** of the
[network-wide context map](/network/strategic-design/context-map). Arrows point
from upstream to downstream.

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 16, "rankSpacing": 30, "padding": 6}}}%%
flowchart LR
    PO["partner-onboarding<br/>Supporting"]
    SI["seller-inbound<br/>Supporting"]
    VC["vendor-connectivity<br/>Supporting"]
    PO -->|"U to D: CF<br/>Kafka approval"| SI
    PO -->|"U to D: CF<br/>Kafka approval"| VC
```

Derived from: model.yaml → contexts[partner-onboarding].publishes;
contexts[seller-inbound].consumes; contexts[vendor-connectivity].consumes.

| Neighbour | Direction | Pattern | Channel | Message | What it does with it |
| --- | --- | --- | --- | --- | --- |
| `seller-inbound` | U → D | Conformist | Kafka `retailnetwork.partner-onboarding.events` | `PartnerApplicationApproved` | With `SELLER`: onboards the seller `id=partnerId`, `name=legalName`, publishing `SellerOnboarded` ([its ADR 0028](https://github.com/IQVO/seller-inbound/blob/develop/docs/adr/0028-an-approved-partner-application-onboards-the-seller.md)). |
| `vendor-connectivity` | U → D | Conformist | Kafka `retailnetwork.partner-onboarding.events` | `PartnerApplicationApproved` | With `VENDOR`: onboards the vendor `id=partnerId`, `name=legalName`, `ackWindowMinutes`, publishing `VendorOnboarded` ([its ADR 0020](https://github.com/IQVO/vendor-connectivity/blob/develop/docs/adr/0020-onboard-the-vendor-from-an-approved-partner-application.md)). |

Both consumers leave an account that already exists unchanged, claim the
CloudEvents `id` in the same transaction as the account and its outbox row, and
dead-letter data their aggregate refuses.

## Notes on the patterns

- **No sibling call in either direction.** The approval is the only contact.
- **No Shared Kernel.** `partnerId` and `legalName` are values copied from the
  event.
- **No channel to the warehouse-systems fleet** (the hard boundary).
