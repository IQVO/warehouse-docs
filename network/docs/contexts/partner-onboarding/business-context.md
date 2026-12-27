---
id: business-context
title: Business Context
sidebar_label: Business Context
description: "Why the network reviews an application before an account exists, who uses it and what is left out."
---

# Business Context

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

## The problem

A company could not register itself with the network, and nothing was reviewed
before an account existed: a manager called `onboardSeller` or `onboardVendor`
directly. Those two commands stay as they are. What was missing is the step
before them: an application, a review and a decision.

**Partner Onboarding** answers: *who asked to join, in which role, and what was
decided?*

## Actors

| Actor | What they do with this context |
| --- | --- |
| A partner applicant | Submits an application, reads it back, withdraws it while it is open. |
| A network partner manager | Lists applications, starts a review, approves or rejects. |
| `seller-inbound` | Downstream: onboards the seller from an approval with the `SELLER` lane. |
| `vendor-connectivity` | Downstream: onboards the vendor from an approval with the `VENDOR` lane. |

"Applicant" and "partner manager" name who is meant to call an operation. There
is no authentication, so nothing enforces it.

## Decisions it makes

1. **One application per requested id.** At most one application of a
   `partnerId` is `SUBMITTED`, `UNDER_REVIEW` or `APPROVED`. A rejected or
   withdrawn one frees the id.
2. **The lanes say who acts.** `lanes` holds `SELLER`, `VENDOR` or both.
   `ackWindowMinutes` (60 to 1440) is required with `VENDOR` and refused
   without it.
3. **Review before decision.** Approve and reject need `UNDER_REVIEW`; a
   rejection needs a reason of at most 200 characters.
4. **A repeat is harmless.** A command already in effect answers the unchanged
   application and publishes nothing.
5. **Contact data stays here.** It is fictional study data: the
   single-application read returns it, and no event, log line or list row
   carries it.

## Deliberately out of scope

- **Accounts.** The seller and vendor accounts belong to `seller-inbound` and
  `vendor-connectivity`.
- **Knowing the outcome downstream.** This context does not learn whether an
  account was created.
- **Authentication.** The fleet has none.
- **Agent surfaces, console screens and reports.** Deferred by the service's
  ADR 0001.
