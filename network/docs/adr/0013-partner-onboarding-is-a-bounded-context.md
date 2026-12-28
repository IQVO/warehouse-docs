---
id: 0013-partner-onboarding-is-a-bounded-context
slug: /adr/0013-partner-onboarding-is-a-bounded-context
title: "13. Partner onboarding is a bounded context"
sidebar_label: "13. Partner onboarding"
sidebar_position: 14
description: "The thirteenth network context: a company applies, a partner manager decides, and the account owners create their own accounts from the approval."
---

# 13. Partner onboarding is a bounded context

## Status

Accepted (2026-12-27). Extends ADR 0001 with a context it did not name.

## Context

A company could not register itself with the network, and nothing was reviewed
before an account existed: a manager created a seller in `seller-inbound` or a
vendor in `vendor-connectivity` directly. One company may want to be both, so
the step before the account belongs to neither of them.

## Decision

- `partner-onboarding` (tier partner, Supporting) is the thirteenth network
  context. It owns one aggregate, `PartnerApplication`, with the states
  `SUBMITTED`, `UNDER_REVIEW`, `APPROVED`, `REJECTED` and `WITHDRAWN`.
- At most one application per `partnerId` is open or approved.
- It makes no sibling call. It publishes its decisions on
  `retailnetwork.partner-onboarding.events`.
- `seller-inbound` (`SELLER` lane) and `vendor-connectivity` (`VENDOR` lane)
  consume `PartnerApplicationApproved` and create their own accounts. An account
  that already exists is left unchanged.
- The manager-only `onboardSeller` and `onboardVendor` commands stay.
- No authentication, as fleet-wide. Contact data is fictional study data and is
  in no event, log line or list row.
- MCP, A2A, a console web remote and an analytics read side are out of scope for
  now.

## Consequences

- One new context, topic, database and gateway route; one new consumer group in
  each of `seller-inbound` and `vendor-connectivity`.
- An account appears asynchronously, and `partner-onboarding` does not learn
  whether it was created (gap G69 in the
  [gap register](/network/strategic-design/model-gap-register)).
