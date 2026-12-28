---
id: sequence-diagrams
title: Sequence Diagrams
sidebar_label: Sequence Diagrams
description: "Runtime sequences of submitting and approving an application."
---

# Sequence Diagrams

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

## 1. SubmitApplication

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant H as http POST applications
    participant I as IdempotencyStore
    participant UC as SubmitApplication
    participant R as ApplicationRepository
    participant OB as Outbox
    H->>I: claim the key
    H->>UC: Execute(submission)
    UC->>R: Save
    alt partnerId held by another application
        R-->>H: 409 partner-id-taken, key released
    else free
        UC->>OB: Append PartnerApplicationSubmitted
        H-->>H: 201, answer stored under the key
    end
```

## 2. ApproveApplication

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 120, "actorMargin": 24, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant H as http POST approvals
    participant UC as ApproveApplication
    participant R as ApplicationRepository
    participant A as Application
    participant OB as Outbox
    participant RL as relay
    participant K as Kafka
    H->>UC: Execute(applicationId)
    UC->>R: Get
    UC->>A: Approve(now)
    alt already APPROVED
        UC-->>H: 200 unchanged, no event
    else UNDER_REVIEW
        UC->>R: Save with the loaded version
        UC->>OB: Append PartnerApplicationApproved
        UC-->>H: 200 APPROVED
        RL->>K: publish from the outbox
    else any other state
        UC-->>H: 409 illegal-transition
    end
```
