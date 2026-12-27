---
id: bounded-context-canvas
title: Bounded Context Canvas
sidebar_label: Bounded Context Canvas
description: "The ddd-crew Bounded Context Canvas for Partner Onboarding."
---

# Bounded Context Canvas

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 16, "rankSpacing": 30, "padding": 6}}}%%
flowchart TB
    AP["partner applicant"] -->|"REST submit, read,<br/>withdraw"| PO["partner-onboarding"]
    PM["partner manager"] -->|"REST list, review,<br/>approve, reject"| PO
    PO -->|"evt PartnerApplication<br/>Approved, SELLER lane"| SI["seller-inbound"]
    PO -->|"evt PartnerApplication<br/>Approved, VENDOR lane"| VC["vendor-connectivity"]
```

## 1. Name

Partner Onboarding (`partner-onboarding`, `PO`), tier `partner`, Supporting.

## 2. Purpose

Let a company apply to work with the network, and let a partner manager review
and decide, before any account exists.

## 3. Strategic classification

| Axis | Value |
| --- | --- |
| Domain | Supporting |
| Business model | Supply enabler |
| Evolution | Custom-built |

## 4. Domain roles

Execution (applications and their review), Gateway for applicants (Open Host
Service).

## 5. Inbound communication

| Sender | Type | Message | Channel |
| --- | --- | --- | --- |
| partner applicant | command | `SubmitApplication`, `WithdrawApplication` | REST `POST /applications`, `POST /applications/{applicationId}/withdrawals` |
| partner manager | command | `StartApplicationReview`, `ApproveApplication`, `RejectApplication` | REST `POST /applications/{applicationId}/reviews`, `POST /applications/{applicationId}/approvals`, `POST /applications/{applicationId}/rejections` |
| applicant, partner manager | query | `GetApplication` | REST `GET /applications/{applicationId}` |
| partner manager | query | `ListApplications` | REST `GET /applications?status=&cursor=&limit=` |

It consumes no event.

## 6. Outbound communication

| Message | Type | Consumers |
| --- | --- | --- |
| `PartnerApplicationSubmitted` | event | none |
| `PartnerApplicationReviewStarted` | event | none |
| `PartnerApplicationApproved` | event | `seller-inbound`, `vendor-connectivity` |
| `PartnerApplicationRejected` | event | none |
| `PartnerApplicationWithdrawn` | event | none |

It makes no synchronous call.

## 7. Ubiquitous language

See [Ubiquitous Language](/network/contexts/partner-onboarding/ubiquitous-language).

## 8. Business decisions

See [Business Context](/network/contexts/partner-onboarding/business-context#decisions-it-makes). As policies:
`PublishDecisionOnly`, `NoContactDataLeaves`, `RetryableRefusalsReleaseTheKey`.

## 9. Assumptions

- The account owners accept the approved `partnerId` and `legalName`; a value
  one of them refuses is dead-lettered there, and this context does not learn it.

## 10. Verification metrics

As built: `partner_onboarding.application.transitions{status}`. Many
`SUBMITTED` with few decisions means reviews are queuing.

## 11. Open questions

- How does an applicant or a manager learn that an account was not created?
  See [the gap register](/network/strategic-design/model-gap-register).
