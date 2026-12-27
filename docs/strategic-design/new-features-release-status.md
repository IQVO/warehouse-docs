---
id: new-features-release-status
title: New network and WMS/WES features
sidebar_label: New features and release status
description: "Which of the network and WMS/WES features merged since 2026-12-25 are released and which are only on develop."
---

# New network and WMS/WES features

State on 2026-12-27, from each repository's release tags and `develop`.
**Released** means the code is in a release tag. **Unreleased** means it is
merged to `develop` and in no tag. Neither says it is running: the cluster was
not queried. Features not merged to `develop` are not listed.

## Retail network

| Feature | Context | State | Events | Switch (default) |
| --- | --- | --- | --- | --- |
| Disruption declarations | [node-topology](/network/contexts/node-topology) | Released `v0.1.14` | `DisruptionDeclared`, `DisruptionRevised`, `DisruptionEnded` | none |
| Disruption delay and risk in promises | [delivery-promise](/network/contexts/delivery-promise) | Unreleased | `PromiseAtRisk` (`DISRUPTION`), `PromiseRiskCleared` | policy `disruptions` (`off`) |
| Undisrupted candidates first | [order-sourcing](/network/contexts/order-sourcing) | Unreleased | consumes the disruption events | policy `avoidDisrupted` (`false`) |
| Disruption delay notice | [customer-ordering](/network/contexts/customer-ordering) | Unreleased | `ShopperNoticeDecided` (`DISRUPTION_DELAY`) | notification policy (`NOBODY`) |
| Delivery changes (later day, hold) | [customer-ordering](/network/contexts/customer-ordering) | Unreleased; the promised window does not move yet | `DeliveryChangeRequested`, `DeliveryChangeApplied`, `DeliveryChangeRefused` | `DELIVERY_CHANGE_POLICY` (`off`) |
| Delivery hold before induction | [last-mile-delivery](/network/contexts/last-mile-delivery) | Unreleased | `DeliveryHoldAccepted`, `DeliveryHoldRefused` | none; needs a consumer group |
| Sort plans | [linehaul-transportation](/network/contexts/linehaul-transportation) | Released `v0.1.11` | `SortPlanPublished` | no plan, no change |
| Containers and misroutes | [linehaul-transportation](/network/contexts/linehaul-transportation) | Unreleased | `ContainerClosed`, `ContainerLoaded`, `PackageMisrouted` | no plan, no check |
| Route offers | [last-mile-delivery](/network/contexts/last-mile-delivery) | Unreleased (`v0.1.15` has only unassigned routes) | `RouteOffered`, `RouteOfferAccepted`, `RouteOfferDeclined`, `RouteOfferExpired`, `RouteUncovered` | opt-in per route |

## WMS and WES

| Feature | Context | State | Events | Switch (default) |
| --- | --- | --- | --- | --- |
| SSCC and despatch advice | [outbound-shipping](/contexts/outbound-shipping) | Unreleased | `DespatchAdviceIssued` | company prefix (none), `SSCC_CLOSE_GATE` (`off`) |
| Pallet build plans | [outbound-shipping](/contexts/outbound-shipping), [product-master](/contexts/product-master) | Unreleased | `PalletBuildPlanned`, `ProductStackingDeclared` | pallet policy per site (none) |
| Count tasks and count policies | [inventory-storage](/contexts/inventory-storage) | Unreleased | `CountTaskRaised`, `CountTaskCompleted` | triggers off; `COUNT_SHORTFALL_MODE` |
| Count work released to the floor | [wes-work-planning](/contexts/wes-work-planning) | Unreleased | consumes the count events | `COUNT_MODE` (`off`) |
| Short pick report | [fulfillment-execution](/contexts/fulfillment-execution) | Unreleased | `PickShortReported` | none |
| Replenishment priority escalation | [pick-face-replenishment](/contexts/pick-face-replenishment), [wes-work-planning](/contexts/wes-work-planning) | Unreleased | `ReplenishmentPriorityRaised` | `REPLENISHMENT_ESCALATION` (off) |
| Shift projection | [warehouse-planning](/contexts/warehouse-planning) | Unreleased | `PathProjectionUpdated`, `CutoffAtRisk`, `CutoffRiskCleared` | off |
| Backlog and head-count snapshots | [wes-work-planning](/contexts/wes-work-planning), [workforce-management](/contexts/workforce-management) | Unreleased | `PathBacklogObserved`, `PathHeadcountSampled` | `PATH_BACKLOG_INTERVAL`, `PATH_HEADCOUNT_INTERVAL` (off) |
| Labour move recommendations | [workforce-management](/contexts/workforce-management) | Unreleased | `LabourMoveRecommended` | `MOVE_RECOMMENDATIONS_ENABLED` (off) |
| Computed stock targets | [network-inventory-planning](/contexts/network-inventory-planning) | Released `v2.0.6` | none | `NIP_POLICY_PROPOSALS_ENABLED` (off) |

Work-driven replenishment (quantities sized to released picks) is not built.
