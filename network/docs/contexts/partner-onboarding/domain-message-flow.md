---
id: domain-message-flow
title: Domain Message Flow
sidebar_label: Domain Message Flow
description: "Domain Message Flow diagrams: an approval for both lanes, a rejection and a withdrawal."
---

# Domain Message Flow

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

## 1. Approval for both lanes

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant AP as applicant
    participant PM as partner manager
    participant PO as partner-onboarding
    participant SI as seller-inbound
    participant VC as vendor-connectivity
    AP->>PO: cmd: SubmitApplication lanes SELLER, VENDOR
    PM->>PO: cmd: StartApplicationReview
    PM->>PO: cmd: ApproveApplication
    PO-->>SI: evt: PartnerApplicationApproved
    PO-->>VC: evt: PartnerApplicationApproved
    Note over SI: SellerOnboarded
    Note over VC: VendorOnboarded
```

## 2. Rejection, then a new application

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant AP as applicant
    participant PM as partner manager
    participant PO as partner-onboarding
    AP->>PO: cmd: SubmitApplication partnerId blue-heron
    PM->>PO: cmd: StartApplicationReview
    PM->>PO: cmd: RejectApplication with a reason
    Note over PO: PartnerApplicationRejected, the id is free
    AP->>PO: cmd: SubmitApplication partnerId blue-heron
    PO-->>AP: 201 SUBMITTED
```

## 3. Withdrawal

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant AP as applicant
    participant PO as partner-onboarding
    AP->>PO: cmd: WithdrawApplication
    PO-->>AP: 200 WITHDRAWN
    Note over PO: PartnerApplicationWithdrawn
```
