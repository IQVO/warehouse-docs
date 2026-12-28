---
id: aggregate-design-canvas
title: Aggregate Design Canvas
sidebar_label: Aggregate Design Canvas
description: "The ddd-crew Aggregate Design Canvas for PartnerApplication."
---

# Aggregate Design Canvas

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

One aggregate root: **PartnerApplication**, Go package
`internal/domain/partnerapplication`.

**Description.** One company's request: `applicationId` (server-issued),
`partnerId`, `legalName`, `contactName`, `contactEmail`, `countryCode`,
`lanes`, `ackWindowMinutes`, `agreementVersion`, `status`, `decisionReason`,
`submittedAt`, `decidedAt` and `version`.

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: SubmitApplication
    SUBMITTED --> UNDER_REVIEW: StartApplicationReview
    UNDER_REVIEW --> APPROVED: ApproveApplication
    UNDER_REVIEW --> REJECTED: RejectApplication
    SUBMITTED --> WITHDRAWN: WithdrawApplication
    UNDER_REVIEW --> WITHDRAWN: WithdrawApplication
    APPROVED --> [*]
    REJECTED --> [*]
    WITHDRAWN --> [*]
```

| Invariant | Error |
| --- | --- |
| `partnerId` matches `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`; names 1 to 120 trimmed characters; one `@` in an email of at most 254; a two-letter upper-case country; agreement version 1 to 32 | `ErrValidation` |
| `lanes` is a non-empty set of `SELLER`, `VENDOR`; `ackWindowMinutes` is 60 to 1440 with `VENDOR` and absent without it | `ErrValidation` |
| A rejection has a reason of 1 to 200 characters, checked before the state | `ErrValidation` |
| At most one application per `partnerId` is `SUBMITTED`, `UNDER_REVIEW` or `APPROVED` (partial unique index) | `ErrPartnerIDTaken` |
| Only the transitions drawn above; a command already in effect is a no-op without an event | `ErrIllegalTransition` |

`decidedAt` is set by an approval or a rejection only; a withdrawal is not a
decision.

| Event | Raised when | Full CloudEvents type |
| --- | --- | --- |
| `PartnerApplicationSubmitted` | submitted | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationSubmitted` |
| `PartnerApplicationReviewStarted` | review started | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationReviewStarted` |
| `PartnerApplicationApproved` | approved | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationApproved` |
| `PartnerApplicationRejected` | rejected | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationRejected` |
| `PartnerApplicationWithdrawn` | withdrawn | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationWithdrawn` |

**Throughput:** rare. **Size:** one row per application. **Read models:** none.
