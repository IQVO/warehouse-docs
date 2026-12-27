---
id: eventstorming
title: EventStorming
sidebar_label: EventStorming
description: "The process-level EventStorming board of Partner Onboarding with its hotspots."
---

# EventStorming

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 16, "rankSpacing": 30, "padding": 6}}}%%
flowchart TB
    classDef cmd fill:#a5d8ff,stroke:#1c7ed6,color:#000
    classDef agg fill:#ffec99,stroke:#f59f00,color:#000
    classDef evt fill:#ffc078,stroke:#e8590c,color:#000
    classDef pol fill:#d0bfff,stroke:#7048e8,color:#000
    classDef hot fill:#ff8787,stroke:#c92a2a,color:#000
    C1["SubmitApplication"]:::cmd --> A["PartnerApplication"]:::agg --> E1["PartnerApplication<br/>Submitted"]:::evt
    C2["StartApplication<br/>Review"]:::cmd --> A --> E2["PartnerApplication<br/>ReviewStarted"]:::evt
    C3["ApproveApplication"]:::cmd --> A --> E3["PartnerApplication<br/>Approved"]:::evt
    E3 --> P1["OnboardSeller<br/>OnApproval"]:::pol --> E4["SellerOnboarded"]:::evt
    E3 --> P2["OnboardVendor<br/>OnApproval"]:::pol --> E5["VendorOnboarded"]:::evt
    H1["The outcome is not<br/>reported back"]:::hot -.- E3
```

Rejection and withdrawal end the process with `PartnerApplicationRejected` or
`PartnerApplicationWithdrawn`; no policy reacts to them.

| Hotspot | Where it comes from |
| --- | --- |
| The outcome is not reported back | A consumer that refuses the data dead-letters it, and the application stays `APPROVED` here. |
