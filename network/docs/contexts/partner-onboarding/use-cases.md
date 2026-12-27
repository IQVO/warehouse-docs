---
id: use-cases
title: Use Cases
sidebar_label: Use Cases
description: "One application service per Partner Onboarding command, with errors mapped to HTTP."
---

# Use Cases

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

## Conventions

- Errors are RFC 9457 `application/problem+json` with type `/problems/<slug>`.
- Every `POST` takes an `Idempotency-Key` kept for 24 hours. A 2xx,
  `malformed-request` and `validation-failed` are stored and replayed; the other
  refusals release the key
  ([service ADR 0004](https://github.com/IQVO/partner-onboarding/blob/develop/docs/adr/0004-idempotency-replay-classes.md)).
- One transaction per command: the aggregate row and its outbox rows commit
  together. A version conflict runs the command once more before answering
  `409 concurrent-update`.

| Problem | HTTP |
| --- | --- |
| `idempotency-key-required`, `idempotency-key-invalid`, `malformed-request` | 400 |
| `invalid-limit`, `invalid-cursor`, `unknown-query-parameter` | 400 |
| `not-found` | 404 |
| `partner-id-taken`, `illegal-transition`, `concurrent-update`, `idempotency-key-reused` | 409 |
| `validation-failed` | 422 |

## SubmitApplication

`POST /applications`, by the applicant. The server issues the `applicationId`;
the application is `SUBMITTED`; `PartnerApplicationSubmitted` is raised. Answers
201; a `partnerId` already held answers `partner-id-taken`.

## StartApplicationReview

`POST /applications/{applicationId}/reviews`, by the partner manager.
`SUBMITTED` to `UNDER_REVIEW`; `PartnerApplicationReviewStarted`.

## ApproveApplication

`POST /applications/{applicationId}/approvals`. `UNDER_REVIEW` to `APPROVED`;
`PartnerApplicationApproved`.

## RejectApplication

`POST /applications/{applicationId}/rejections` with `{"reason": "..."}`.
`UNDER_REVIEW` to `REJECTED`; `PartnerApplicationRejected`.

## WithdrawApplication

`POST /applications/{applicationId}/withdrawals`, by the applicant. `SUBMITTED`
or `UNDER_REVIEW` to `WITHDRAWN`; `PartnerApplicationWithdrawn`.

## Reads

`GET /applications/{applicationId}` returns the application with its contact
data. `GET /applications?status=&cursor=&limit=` returns a keyset page ordered
by (`submittedAt`, `applicationId`), 1 to 500 rows (default 100), without
contact data.
