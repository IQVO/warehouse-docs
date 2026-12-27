---
id: core-domain-chart
title: Core Domain Chart
sidebar_label: Core Domain Chart
description: "Why Partner Onboarding is a Supporting subdomain."
---

# Core Domain Chart

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

```mermaid
quadrantChart
    title partner-onboarding on the Core Domain Chart
    x-axis Low model complexity --> High model complexity
    y-axis Low business differentiation --> High business differentiation
    quadrant-1 Core
    quadrant-2 Decisive - Short-term Core
    quadrant-3 Supporting
    quadrant-4 Generic
    partner-onboarding context: [0.18, 0.20]
```

Derived from: model.yaml → contexts[partner-onboarding].chart and
.classification. The point is a modelling judgement of this documentation.

## Classification: Supporting

- **Differentiation is low (y = 0.20).** Taking an application and reviewing it
  is common practice. It decides no promise, no path and no price.
- **Model complexity is low (x = 0.18).** One aggregate with five states, no
  consumed events and no read model.

It is its own context because it has its own actor (a company that is not yet a
partner), its own lifecycle and its own data (contact data that must not leave),
and because one application can feed two different account owners.
