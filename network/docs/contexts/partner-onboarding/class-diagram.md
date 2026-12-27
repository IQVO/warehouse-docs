---
id: class-diagram
title: Class Diagram
sidebar_label: Class Diagram
description: "UML class diagram of the Partner Onboarding domain model and its hexagonal layout."
---

# Class Diagram

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

```mermaid
classDiagram
    direction TB
    class Application {
        <<AggregateRoot>>
        +Submit(id, submission, now)$ Application
        +StartReview(now) events
        +Approve(now) events
        +Reject(reason, now) events
        +Withdraw(now) events
        +Snapshot() Snapshot
    }
    class Snapshot {
        <<ValueObject>>
        ID ID
        PartnerID PartnerID
        LegalName string
        CountryCode string
        Lanes Lane[]
        AckWindowMinutes int
        Status Status
        Version int64
    }
    class Lane {
        <<enumeration>>
        SELLER
        VENDOR
    }
    class Status {
        <<enumeration>>
        SUBMITTED
        UNDER_REVIEW
        APPROVED
        REJECTED
        WITHDRAWN
    }
    Application *-- Snapshot
    Snapshot --> Lane
    Snapshot --> Status
```

The snapshot also holds the contact data, the agreement version, the decision
reason and the two instants.

## Hexagonal layout

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 16, "rankSpacing": 30, "padding": 6}}}%%
flowchart LR
    IN["adapters/inbound/http"] --> UC["application/usecases"] --> DOM["domain/partnerapplication"]
    UC --> PORTS["application/ports"]
    OUT["adapters/outbound:<br/>postgres, kafka, outbox"] --> PORTS
```
