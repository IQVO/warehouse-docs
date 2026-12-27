---
id: index
title: Bounded Contexts
sidebar_label: Overview
description: "The thirteen retail-network bounded contexts, each documented with the same 14-page ddd-crew pack."
slug: /contexts
---

# Bounded Contexts

Every context has the same page set, in the same order, so contexts can be
compared page for page: business context, ubiquitous language, core domain
chart, bounded context canvas, context map, aggregate design canvas, domain
events, domain message flow, EventStorming, use cases, class diagram, entity
relationship and sequence diagrams. All are derived from
[`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml).

| Context | Classification | Tier | Aggregates | Events published | Events consumed |
| --- | --- | --- | --- | --- | --- |
| [`node-topology`](/network/contexts/node-topology) | <span class="badge-supporting">Supporting</span> | `logistics` | 5 | 14 | 0 |
| [`offer-availability`](/network/contexts/offer-availability) | <span class="badge-supporting">Supporting</span> | `commerce` | 3 | 9 | 8 |
| [`delivery-promise`](/network/contexts/delivery-promise) | <span class="badge-core">Core</span> | `commerce` | 3 | 13 | 42 |
| [`customer-ordering`](/network/contexts/customer-ordering) | <span class="badge-generic">Generic</span> | `commerce` | 3 | 6 | 22 |
| [`order-sourcing`](/network/contexts/order-sourcing) | <span class="badge-core">Core</span> | `commerce` | 2 | 15 | 39 |
| [`vendor-connectivity`](/network/contexts/vendor-connectivity) | <span class="badge-supporting">Supporting</span> | `partner` | 3 | 12 | 18 |
| [`linehaul-transportation`](/network/contexts/linehaul-transportation) | <span class="badge-supporting">Supporting</span> | `logistics` | 6 | 14 | 13 |
| [`last-mile-delivery`](/network/contexts/last-mile-delivery) | <span class="badge-supporting">Supporting</span> | `logistics` | 4 | 20 | 5 |
| [`shipping-and-tracking`](/network/contexts/shipping-and-tracking) | <span class="badge-generic">Generic</span> | `logistics` | 2 | 13 | 15 |
| [`node-performance`](/network/contexts/node-performance) | <span class="badge-supporting">Supporting</span> | `partner` | 1 | 3 | 15 |
| [`seller-inbound`](/network/contexts/seller-inbound) | <span class="badge-supporting">Supporting</span> | `partner` | 4 | 10 | 12 |
| [`customer-returns`](/network/contexts/customer-returns) | <span class="badge-supporting">Supporting</span> | `commerce` | 1 | 4 | 10 |
| [`partner-onboarding`](/network/contexts/partner-onboarding) | <span class="badge-supporting">Supporting</span> | `partner` | 1 | 5 | 0 |

The counts are the lengths of each context's `aggregates`, `publishes`
(analytics-only events included) and `consumes` lists in the model.

Future contexts named by the model but not documented:
`customer-notification`, `payments-and-invoicing`. `inventory-placement`, named
earlier, is absorbed by `seller-inbound`
([ADR 0009](/network/adr/0009-seller-inbound-and-case-packed-shipments));
`customer-returns`, named there until
[ADR 0012](/network/adr/0012-customer-returns-is-a-bounded-context), is the
twelfth context above. `partner-onboarding` is the thirteenth
([ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)).
