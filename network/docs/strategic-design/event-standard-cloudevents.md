---
id: event-standard-cloudevents
title: Event Standard (CloudEvents)
sidebar_label: Event Standard
description: "The CloudEvents 1.0 envelope, naming and topic rules every retail-network event follows, and the full catalogue of event types."
---

# Event Standard (CloudEvents)

:::info[Generated from the model]
This page is generated from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml) by `network/scripts/gen_pages.py`. Edit the model, then regenerate; CI fails when the page and the model disagree.
:::


Every Kafka message in the network is a CloudEvents 1.0 structured JSON
envelope, the same rule the warehouse-systems fleet applies to itself. The
namespace is different on purpose (see
[ADR 0007](/network/adr/0007-cloudevents-namespace)): the two organizations share no
topic, so no consumer can mistake one organization's event for the other's.

| Attribute | Rule |
| --- | --- |
| `specversion` | `1.0` |
| `type` | `com.retailnetwork.<tier>.<context>.<entity>.<EventName>` (`<entity>` is the lower-case name of the aggregate or read-side model that raises the event, exactly the entity field of the published event below. Consumers dispatch on the full type string.) |
| `source` | `/retailnetwork/<context>` |
| `subject` | aggregate root id (also the Kafka partition key) |
| `dataschema` | `urn:retailnetwork:<context>:events:<EventName>:v1` |
| `datacontenttype` | `application/json` |
| `id` | UUID; consumers are idempotent on it (inbox table `processed_events`) |
| `time` | the instant the fact became true, not the publish time |
| Topic | `retailnetwork.<context>.events` (integration), `retailnetwork.<context>.analytics` (analytics) |

Tiers (the `<tier>` segment):

| Tier | Contexts |
| --- | --- |
| `commerce` | `offer-availability`, `delivery-promise`, `customer-ordering`, `order-sourcing`, `customer-returns` |
| `logistics` | `node-topology`, `linehaul-transportation`, `last-mile-delivery`, `shipping-and-tracking` |
| `partner` | `vendor-connectivity`, `node-performance`, `seller-inbound`, `partner-onboarding` |

**Release marks.** `release: develop` on a published or consumed event means the code is merged to the repository's develop branch and is in no release tag (checked 2026-12-27). Aggregate, policy and business texts say "Unreleased" for the same state. No mark means released. Released does not mean deployed.

Integration rules carried by every context:

- Every context owns its database; no shared tables.
- Every published event leaves through a transactional outbox.
- Every consumer is idempotent on the CloudEvents id (inbox table).
- Consumers dispatch on the full type string, never on a suffix.
- Sibling data used in a decision is a local, event-fed read model; the promise hot path makes no synchronous call.
- Synchronous in-organization calls exist only where a caller needs an answer inside a user or vendor request (listed under sync_calls).

## Example envelope

```json
{
  "specversion": "1.0",
  "id": "7b1d3f0e-2c4a-4f7e-9a51-3c2b8e6d1f20",
  "source": "/retailnetwork/order-sourcing",
  "type": "com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentReleasedToNode",
  "subject": "asg-01J9Z6Q8K2",
  "time": "2026-10-22T14:05:11Z",
  "datacontenttype": "application/json",
  "dataschema": "urn:retailnetwork:order-sourcing:events:FulfillmentReleasedToNode:v1",
  "data": {
    "assignmentId": "asg-01J9Z6Q8K2",
    "releaseNo": 1,
    "orderId": "co-88231",
    "groupNo": 1,
    "nodeId": "N-VWS-AUS3",
    "pickupDepartureId": "dep-AUS3-20261022-1800",
    "requiredShipBy": "2026-10-22T23:00:00Z",
    "promisedDeliverByLatest": "2026-10-23T21:00:00Z",
    "tier": "NEXT_DAY",
    "lines": [{"catalogItemId": "ci-1001", "listingId": "lst-1001-AUS3", "quantity": 2}]
  }
}
```

## Event catalogue

### `node-topology`

Topic `retailnetwork.node-topology.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `NodeRegistered` | `com.retailnetwork.logistics.node-topology.node.NodeRegistered` | `offer-availability`, `delivery-promise`, `order-sourcing`, `linehaul-transportation`, `last-mile-delivery`, `node-performance`, `vendor-connectivity`, `seller-inbound`, `shipping-and-tracking`, `customer-returns` |
| `NodeOperationalProfileDeclared` | `com.retailnetwork.logistics.node-topology.node.NodeOperationalProfileDeclared` | `delivery-promise`, `order-sourcing`, `linehaul-transportation`, `node-performance`, `vendor-connectivity`, `seller-inbound` |
| `NodeActivated` | `com.retailnetwork.logistics.node-topology.node.NodeActivated` | `offer-availability`, `delivery-promise`, `order-sourcing`, `linehaul-transportation`, `vendor-connectivity`, `seller-inbound`, `shipping-and-tracking`, `customer-returns` |
| `NodeSuspended` | `com.retailnetwork.logistics.node-topology.node.NodeSuspended` | `offer-availability`, `delivery-promise`, `order-sourcing`, `linehaul-transportation`, `vendor-connectivity`, `seller-inbound`, `shipping-and-tracking`, `customer-returns` |
| `NodeRetired` | `com.retailnetwork.logistics.node-topology.node.NodeRetired` | `offer-availability`, `delivery-promise`, `order-sourcing`, `linehaul-transportation`, `vendor-connectivity`, `seller-inbound`, `shipping-and-tracking`, `customer-returns` |
| `LaneOpened` | `com.retailnetwork.logistics.node-topology.lane.LaneOpened` | `linehaul-transportation`, `delivery-promise`, `order-sourcing` |
| `LaneCostDeclared` | `com.retailnetwork.logistics.node-topology.lane.LaneCostDeclared` | `order-sourcing` |
| `LaneEmissionDeclared` | `com.retailnetwork.logistics.node-topology.lane.LaneEmissionDeclared` | `order-sourcing` |
| `LaneClosed` | `com.retailnetwork.logistics.node-topology.lane.LaneClosed` | `linehaul-transportation`, `delivery-promise`, `order-sourcing` |
| `ServiceAreaAssigned` | `com.retailnetwork.logistics.node-topology.servicearea.ServiceAreaAssigned` | `delivery-promise`, `order-sourcing`, `last-mile-delivery`, `shipping-and-tracking`, `customer-returns` |
| `RegionDefined` | `com.retailnetwork.logistics.node-topology.region.RegionDefined` | `delivery-promise`, `order-sourcing` |
| `DisruptionDeclared` | `com.retailnetwork.logistics.node-topology.disruption.DisruptionDeclared` | `delivery-promise` (handling unreleased), `order-sourcing` (handling unreleased) |
| `DisruptionRevised` | `com.retailnetwork.logistics.node-topology.disruption.DisruptionRevised` | `delivery-promise` (handling unreleased), `order-sourcing` (handling unreleased) |
| `DisruptionEnded` | `com.retailnetwork.logistics.node-topology.disruption.DisruptionEnded` | `delivery-promise` (handling unreleased), `order-sourcing` (handling unreleased) |

### `offer-availability`

Topic `retailnetwork.offer-availability.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `CatalogItemCreated` | `com.retailnetwork.commerce.offer-availability.catalogitem.CatalogItemCreated` | `delivery-promise`, `shipping-and-tracking` |
| `CatalogItemDiscontinued` | `com.retailnetwork.commerce.offer-availability.catalogitem.CatalogItemDiscontinued` | `delivery-promise`, `order-sourcing` |
| `CatalogItemPackagingDeclared` | `com.retailnetwork.commerce.offer-availability.catalogitem.CatalogItemPackagingDeclared` | `seller-inbound`, `vendor-connectivity` |
| `CatalogItemPackLevelRetired` | `com.retailnetwork.commerce.offer-availability.catalogitem.CatalogItemPackLevelRetired` | `seller-inbound`, `vendor-connectivity` |
| `ListingCreated` | `com.retailnetwork.commerce.offer-availability.listing.ListingCreated` | `delivery-promise`, `order-sourcing`, `vendor-connectivity` |
| `ListingAvailabilityChanged` | `com.retailnetwork.commerce.offer-availability.listing.ListingAvailabilityChanged` | `delivery-promise`, `order-sourcing`, `seller-inbound` |
| `ListingSuppressed` | `com.retailnetwork.commerce.offer-availability.listing.ListingSuppressed` | `delivery-promise`, `order-sourcing` |
| `ListingRestored` | `com.retailnetwork.commerce.offer-availability.listing.ListingRestored` | `delivery-promise`, `order-sourcing` |
| `InventoryFeedApplied` | `com.retailnetwork.commerce.offer-availability.inventoryfeed.InventoryFeedApplied` | `node-performance` |

### `delivery-promise`

Topic `retailnetwork.delivery-promise.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `PromiseMade` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseMade` | analytics only |
| `PromiseConfirmed` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseConfirmed` | analytics only |
| `PromiseAtRisk` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseAtRisk` | `customer-ordering` |
| `PromiseRevised` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseRevised` | `customer-ordering`, `order-sourcing` |
| `PromiseKept` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseKept` | `node-performance`, `customer-ordering` |
| `PromiseBroken` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseBroken` | `node-performance`, `customer-ordering` |
| `PromiseReleased` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseReleased` | analytics only |
| `PromiseCancelled` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseCancelled` | analytics only |
| `PromiseBookExhausted` | `com.retailnetwork.commerce.delivery-promise.promisebook.PromiseBookExhausted` | `order-sourcing` |
| `PromiseUnkeepable` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseUnkeepable` | `customer-ordering` |
| `DeliveryOfferQuoted` | `com.retailnetwork.commerce.delivery-promise.deliveryoffer.DeliveryOfferQuoted` | analytics only |
| `PromisePolicyPublished` | `com.retailnetwork.commerce.delivery-promise.promisepolicy.PromisePolicyPublished` | analytics only |
| `PromiseRiskCleared` | `com.retailnetwork.commerce.delivery-promise.promise.PromiseRiskCleared` | `customer-ordering` |

### `customer-ordering`

Topic `retailnetwork.customer-ordering.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `CustomerOrderPlaced` | `com.retailnetwork.commerce.customer-ordering.customerorder.CustomerOrderPlaced` | `order-sourcing`, `delivery-promise`, `customer-returns` |
| `CustomerOrderCancelled` | `com.retailnetwork.commerce.customer-ordering.customerorder.CustomerOrderCancelled` | `order-sourcing`, `delivery-promise` |
| `ShopperNoticeDecided` | `com.retailnetwork.commerce.customer-ordering.order.ShopperNoticeDecided` | `customer-returns` |
| `DeliveryChangeRequested` (unreleased) | `com.retailnetwork.commerce.customer-ordering.customerorder.DeliveryChangeRequested` | `last-mile-delivery` |
| `DeliveryChangeApplied` (unreleased) | `com.retailnetwork.commerce.customer-ordering.customerorder.DeliveryChangeApplied` | `delivery-promise` |
| `DeliveryChangeRefused` (unreleased) | `com.retailnetwork.commerce.customer-ordering.customerorder.DeliveryChangeRefused` | none |

### `order-sourcing`

Topic `retailnetwork.order-sourcing.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `FulfillmentQueued` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentQueued` | analytics only |
| `FulfillmentReleasedToNode` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentReleasedToNode` | `vendor-connectivity`, `linehaul-transportation`, `seller-inbound`, `customer-returns` |
| `FulfillmentReleaseWithdrawn` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentReleaseWithdrawn` | `vendor-connectivity` |
| `FulfillmentReassigned` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentReassigned` | `linehaul-transportation` |
| `FulfillmentLocked` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentLocked` | `delivery-promise`, `customer-ordering`, `linehaul-transportation`, `customer-returns` |
| `FulfillmentShipped` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentShipped` | `customer-ordering`, `delivery-promise` |
| `FulfillmentDelivered` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentDelivered` | analytics only |
| `FulfillmentUnsourceable` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentUnsourceable` | `delivery-promise`, `customer-ordering` |
| `FulfillmentCancelled` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentCancelled` | `vendor-connectivity`, `linehaul-transportation`, `customer-ordering`, `seller-inbound` |
| `FulfillmentCancelRefused` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentCancelRefused` | `customer-ordering` |
| `FulfillmentConstraintRevised` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentConstraintRevised` | analytics only |
| `FulfillmentSourcingDecided` | `com.retailnetwork.commerce.order-sourcing.assignment.FulfillmentSourcingDecided` | analytics only |
| `SourcingPolicyPublished` | `com.retailnetwork.commerce.order-sourcing.policy.SourcingPolicyPublished` | analytics only |
| `AssignmentsConsolidated` | `com.retailnetwork.commerce.order-sourcing.assignment.AssignmentsConsolidated` | analytics only |
| `AssignmentsDeconsolidated` | `com.retailnetwork.commerce.order-sourcing.assignment.AssignmentsDeconsolidated` | analytics only |

### `vendor-connectivity`

Topic `retailnetwork.vendor-connectivity.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `VendorOnboarded` | `com.retailnetwork.partner.vendor-connectivity.vendoraccount.VendorOnboarded` | `node-performance` |
| `PurchaseOrderIssued` | `com.retailnetwork.partner.vendor-connectivity.purchaseorder.PurchaseOrderIssued` | `node-performance` |
| `PurchaseOrderAccepted` | `com.retailnetwork.partner.vendor-connectivity.purchaseorder.PurchaseOrderAccepted` | `order-sourcing`, `node-performance` |
| `PurchaseOrderRejected` | `com.retailnetwork.partner.vendor-connectivity.purchaseorder.PurchaseOrderRejected` | `order-sourcing`, `node-performance` |
| `PurchaseOrderExpired` | `com.retailnetwork.partner.vendor-connectivity.purchaseorder.PurchaseOrderExpired` | `order-sourcing`, `node-performance` |
| `PurchaseOrderCancelled` | `com.retailnetwork.partner.vendor-connectivity.purchaseorder.PurchaseOrderCancelled` | analytics only |
| `VendorShipmentConfirmed` | `com.retailnetwork.partner.vendor-connectivity.purchaseorder.VendorShipmentConfirmed` | `order-sourcing`, `shipping-and-tracking`, `node-performance` |
| `SubmissionProcessed` | `com.retailnetwork.partner.vendor-connectivity.submission.SubmissionProcessed` | `node-performance` |
| `InboundReceiptSubmitted` | `com.retailnetwork.partner.vendor-connectivity.inboundreceipt.InboundReceiptSubmitted` | `seller-inbound`, `node-performance` |
| `VendorReturnOutcomeSubmitted` | `com.retailnetwork.partner.vendor-connectivity.returnoutcome.VendorReturnOutcomeSubmitted` | `customer-returns` |
| `VendorSuspended` | `com.retailnetwork.partner.vendor-connectivity.vendoraccount.VendorSuspended` | - |
| `VendorReinstated` | `com.retailnetwork.partner.vendor-connectivity.vendoraccount.VendorReinstated` | - |

### `linehaul-transportation`

Topic `retailnetwork.linehaul-transportation.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `DepartureScheduled` | `com.retailnetwork.logistics.linehaul-transportation.departure.DepartureScheduled` | `delivery-promise`, `order-sourcing` |
| `DepartureCapacityChanged` | `com.retailnetwork.logistics.linehaul-transportation.departure.DepartureCapacityChanged` | `delivery-promise`, `order-sourcing` |
| `DepartureCancelled` | `com.retailnetwork.logistics.linehaul-transportation.departure.DepartureCancelled` | `delivery-promise`, `order-sourcing` |
| `DepartureDeparted` | `com.retailnetwork.logistics.linehaul-transportation.departure.DepartureDeparted` | analytics only |
| `DepartureArrived` | `com.retailnetwork.logistics.linehaul-transportation.departure.DepartureArrived` | analytics only |
| `LoadClosed` | `com.retailnetwork.logistics.linehaul-transportation.load.LoadClosed` | analytics only |
| `LoadDeparted` | `com.retailnetwork.logistics.linehaul-transportation.load.LoadDeparted` | `shipping-and-tracking`, `delivery-promise` |
| `LoadArrived` | `com.retailnetwork.logistics.linehaul-transportation.load.LoadArrived` | `shipping-and-tracking`, `last-mile-delivery`, `delivery-promise` |
| `BookingMoved` | `com.retailnetwork.logistics.linehaul-transportation.departure.BookingMoved` | `delivery-promise`, `order-sourcing` |
| `BookingFailed` | `com.retailnetwork.logistics.linehaul-transportation.departure.BookingFailed` | `delivery-promise`, `order-sourcing` |
| `SortPlanPublished` | `com.retailnetwork.logistics.linehaul-transportation.sortplan.SortPlanPublished` | none yet |
| `ContainerClosed` (unreleased) | `com.retailnetwork.logistics.linehaul-transportation.container.ContainerClosed` | none yet |
| `ContainerLoaded` (unreleased) | `com.retailnetwork.logistics.linehaul-transportation.container.ContainerLoaded` | analytics only |
| `PackageMisrouted` (unreleased) | `com.retailnetwork.logistics.linehaul-transportation.misroute.PackageMisrouted` | none yet |

### `last-mile-delivery`

Topic `retailnetwork.last-mile-delivery.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `DeliveryWaveScheduled` | `com.retailnetwork.logistics.last-mile-delivery.wave.DeliveryWaveScheduled` | `delivery-promise`, `order-sourcing` |
| `WaveCostDeclared` | `com.retailnetwork.logistics.last-mile-delivery.wave.WaveCostDeclared` | `order-sourcing` |
| `WaveEmissionDeclared` | `com.retailnetwork.logistics.last-mile-delivery.wave.WaveEmissionDeclared` | `order-sourcing` |
| `DeliveryWaveCapacityChanged` | `com.retailnetwork.logistics.last-mile-delivery.wave.DeliveryWaveCapacityChanged` | `delivery-promise`, `order-sourcing` |
| `DeliveryWaveCancelled` | `com.retailnetwork.logistics.last-mile-delivery.wave.DeliveryWaveCancelled` | `delivery-promise`, `order-sourcing` |
| `RoutePlanned` | `com.retailnetwork.logistics.last-mile-delivery.route.RoutePlanned` | analytics only |
| `PackageOutForDelivery` | `com.retailnetwork.logistics.last-mile-delivery.route.PackageOutForDelivery` | `shipping-and-tracking` |
| `PackagePickupOut` | `com.retailnetwork.logistics.last-mile-delivery.route.PackagePickupOut` | none (dormant: no writer inducts a PICKUP yet) |
| `StopEtaWindowAssigned` | `com.retailnetwork.logistics.last-mile-delivery.route.StopEtaWindowAssigned` | `shipping-and-tracking` |
| `DeliveryAttempted` | `com.retailnetwork.logistics.last-mile-delivery.route.DeliveryAttempted` | `shipping-and-tracking` |
| `PackageNotAttempted` | `com.retailnetwork.logistics.last-mile-delivery.route.PackageNotAttempted` | none yet |
| `RouteReleased` | `com.retailnetwork.logistics.last-mile-delivery.route.RouteReleased` | none yet |
| `PackageInductionDeferred` | `com.retailnetwork.logistics.last-mile-delivery.packageattempthistory.PackageInductionDeferred` | `delivery-promise` |
| `PackageReturnInitiated` | `com.retailnetwork.logistics.last-mile-delivery.packageattempthistory.PackageReturnInitiated` | `shipping-and-tracking` |
| `DeliveryPointFlagged` | `com.retailnetwork.logistics.last-mile-delivery.deliverypointprofile.DeliveryPointFlagged` | `shipping-and-tracking` |
| `RouteOffered` (unreleased) | `com.retailnetwork.logistics.last-mile-delivery.route.RouteOffered` | none yet |
| `RouteOfferAccepted` (unreleased) | `com.retailnetwork.logistics.last-mile-delivery.route.RouteOfferAccepted` | none yet |
| `RouteOfferDeclined` (unreleased) | `com.retailnetwork.logistics.last-mile-delivery.route.RouteOfferDeclined` | none yet |
| `RouteOfferExpired` (unreleased) | `com.retailnetwork.logistics.last-mile-delivery.route.RouteOfferExpired` | none yet |
| `RouteUncovered` (unreleased) | `com.retailnetwork.logistics.last-mile-delivery.route.RouteUncovered` | none yet |
| `DeliveryHoldAccepted` (unreleased) | `com.retailnetwork.logistics.last-mile-delivery.deliveryhold.DeliveryHoldAccepted` | `customer-ordering`, `shipping-and-tracking` |
| `DeliveryHoldRefused` (unreleased) | `com.retailnetwork.logistics.last-mile-delivery.deliveryhold.DeliveryHoldRefused` | `customer-ordering` |

### `shipping-and-tracking`

Topic `retailnetwork.shipping-and-tracking.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `LabelIssued` | `com.retailnetwork.logistics.shipping-and-tracking.label.LabelIssued` | `linehaul-transportation`, `customer-ordering`, `last-mile-delivery` |
| `LabelVoided` | `com.retailnetwork.logistics.shipping-and-tracking.label.LabelVoided` | `customer-ordering`, `linehaul-transportation` |
| `PackageScanned` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageScanned` | `customer-ordering` |
| `PackageHandedOver` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageHandedOver` | `node-performance` |
| `PackageDelivered` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageDelivered` | `delivery-promise`, `order-sourcing`, `customer-ordering` |
| `PackageExceptionRaised` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageExceptionRaised` | `delivery-promise`, `customer-ordering` |
| `PackageReturned` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageReturned` | `delivery-promise`, `customer-ordering` |
| `PackageLost` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageLost` | `delivery-promise`, `customer-ordering` |
| `PackageEtaWindowAssigned` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageEtaWindowAssigned` | `customer-ordering` |
| `PackageDeliveryPointFlagged` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageDeliveryPointFlagged` | `customer-ordering` |
| `PackageHandedToCarrier` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageHandedToCarrier` | `delivery-promise` |
| `PackageReadyForCollection` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageReadyForCollection` | `delivery-promise` |
| `PackageCollected` | `com.retailnetwork.logistics.shipping-and-tracking.journey.PackageCollected` | - |

### `node-performance`

Topic `retailnetwork.node-performance.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `NodeScorecardUpdated` | `com.retailnetwork.partner.node-performance.scorecard.NodeScorecardUpdated` | `delivery-promise`, `order-sourcing` |
| `NodeThresholdBreached` | `com.retailnetwork.partner.node-performance.scorecard.NodeThresholdBreached` | analytics only |
| `NodeTierEligibilityChanged` | `com.retailnetwork.partner.node-performance.scorecard.NodeTierEligibilityChanged` | `delivery-promise` |

### `seller-inbound`

Topic `retailnetwork.seller-inbound.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `SellerOnboarded` | `com.retailnetwork.partner.seller-inbound.seller.SellerOnboarded` | analytics only |
| `PlacementPlanSuggested` | `com.retailnetwork.partner.seller-inbound.placementplan.PlacementPlanSuggested` | analytics only in v1 (ADR 0012) |
| `SellerSuspended` | `com.retailnetwork.partner.seller-inbound.seller.SellerSuspended` | `offer-availability` |
| `SellerReinstated` | `com.retailnetwork.partner.seller-inbound.seller.SellerReinstated` | `offer-availability` |
| `InboundPlanConfirmed` | `com.retailnetwork.partner.seller-inbound.inboundplan.InboundPlanConfirmed` | analytics only |
| `InboundShipmentLabelled` | `com.retailnetwork.partner.seller-inbound.inboundshipment.InboundShipmentLabelled` | `vendor-connectivity` |
| `InboundShipmentShipped` | `com.retailnetwork.partner.seller-inbound.inboundshipment.InboundShipmentShipped` | `vendor-connectivity`, `node-performance` |
| `InboundShipmentReceived` | `com.retailnetwork.partner.seller-inbound.inboundshipment.InboundShipmentReceived` | `vendor-connectivity`, `offer-availability` |
| `InboundDiscrepancyRecorded` | `com.retailnetwork.partner.seller-inbound.inboundshipment.InboundDiscrepancyRecorded` | analytics only |
| `SellerComplianceViolationRecorded` | `com.retailnetwork.partner.seller-inbound.seller.SellerComplianceViolationRecorded` | analytics only |

### `customer-returns`

Topic `retailnetwork.customer-returns.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `ReturnAuthorized` | `com.retailnetwork.commerce.customer-returns.returnauthorization.ReturnAuthorized` | `vendor-connectivity` |
| `ReturnLabelIssued` | `com.retailnetwork.commerce.customer-returns.returnauthorization.ReturnLabelIssued` | `vendor-connectivity` |
| `ReturnCompleted` | `com.retailnetwork.commerce.customer-returns.returnauthorization.ReturnCompleted` | `offer-availability` |
| `ReturnCancelled` | `com.retailnetwork.commerce.customer-returns.returnauthorization.ReturnCancelled` | `vendor-connectivity` |

### `partner-onboarding`

Topic `retailnetwork.partner-onboarding.events`.

| Event | CloudEvents type | Consumers |
| --- | --- | --- |
| `PartnerApplicationSubmitted` (unreleased) | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationSubmitted` | - |
| `PartnerApplicationReviewStarted` (unreleased) | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationReviewStarted` | - |
| `PartnerApplicationApproved` (unreleased) | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationApproved` | `seller-inbound`, `vendor-connectivity` |
| `PartnerApplicationRejected` (unreleased) | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationRejected` | - |
| `PartnerApplicationWithdrawn` (unreleased) | `com.retailnetwork.partner.partner-onboarding.partnerapplication.PartnerApplicationWithdrawn` | - |

## Reason vocabularies

Closed vocabularies of reason-like fields (`reason`, `cause`, `kind`, `outcome`), one block per owning context, from `contexts[*].reasons` in the model. A value is listed only when the spec or the domain code of the built service has it. Fields that carry free text are not listed. A consumer line names a consumer that branches on a value; consumers that only store the text are not listed.

### Reasons of `node-topology`

**`DisruptionKind`**: What kind of disruption was declared. NodeSuspended.reason stays free text.

Appears in: `DisruptionDeclared.kind`, `DisruptionRevised.kind`.

| Value | Meaning |
| --- | --- |
| `WEATHER` | Weather. |
| `STRIKE` | A strike. |
| `CLOSURE` | A forecast closure; it closes nothing by itself. |
| `OTHER` | Anything else. |

### Reasons of `offer-availability`

**`ListingSuppressionReason`**: Why a listing is SUPPRESSED.

Appears in: `ListingSuppressed.reason`, REST `SuppressionReason`, REST `Listing.suppressionReason`.

| Value | Meaning |
| --- | --- |
| `NODE_NOT_SELLABLE` | The listing's node is not ACTIVE; the listing is restored when the node activates. |
| `DISCONTINUED` | The catalogue item is discontinued; final, the listing is never restored. |
| `OWNER_SUSPENDED` | The listing's owner (ownerRef) is a suspended seller; the listing is reconciled when the seller is reinstated. Lowest precedence: DISCONTINUED, then NODE_NOT_SELLABLE, then OWNER_SUSPENDED. |

### Reasons of `delivery-promise`

**`PromiseBrokenCause`**: Why a judged promise is BROKEN (ADR 0002 A18).

Appears in: `PromiseBroken.cause`, REST `Judgement.cause`.

| Value | Meaning |
| --- | --- |
| `LATE` | The group was delivered after deliverByLatest; PromiseBroken carries deliveredAt and lateByMinutes. |
| `LOST` | A package of the group was declared lost (PackageLost) before delivery; there is no deliveredAt. |
| `RETURNED` | A package of the group was returned (PackageReturned) before delivery; there is no deliveredAt. |

Branched on by `node-performance` (`LATE`): Only LATE counts against the node (node-performance ADR 0002 A8); LOST and RETURNED are network and shopper causes and record no observation.

**`PromiseAtRiskReason`**: Why a promise went AT_RISK. The revision that follows (PromiseRevised) and PromiseUnkeepable carry the same value.

Appears in: `PromiseAtRisk.reason`, `PromiseRevised.reason`, `PromiseUnkeepable.reason`, REST `Promise.atRiskReason`, REST `Revision.reason`.

| Value | Meaning |
| --- | --- |
| `NODE_UNSOURCEABLE` | order-sourcing published FulfillmentUnsourceable for the promise's group. |
| `PACKAGE_EXCEPTION` | shipping-and-tracking published PackageExceptionRaised for a package of the group. |
| `INDUCTION_DEFERRED` | last-mile-delivery published PackageInductionDeferred for a package of the group. |
| `DEPARTURE_CANCELLED` | A departure on the promise's witness path was cancelled (DepartureCancelled). |
| `WAVE_CANCELLED` | The delivery wave on the promise's witness path was cancelled (DeliveryWaveCancelled). |
| `BOOKING_FAILED` | linehaul-transportation could not book the group's package on any departure (BookingFailed). |
| `BOOKING_MOVED` | The group's package was rebooked on another departure (BookingMoved). |
| `PREDICTED_LATE` | The FlagPredictedLate sweep found a departure of the witness path past its expected arrival with no arrival seen (delivery-promise ADR 0021). The promise stays AT_RISK until it is judged, even if the load arrives later; it is re-promised only when its window is no longer reachable. |
| `DISRUPTION` | Unreleased: a declared disruption makes the path miss its window; the promise is held and cleared when the window is reachable again. |
| `CUSTOMER_REQUESTED` | Unreleased, on PromiseRevised only: the shopper moved the delivery to a later day; the promise was never at risk. |

**`PromiseReleaseReason`**: Why a PROVISIONAL promise was RELEASED.

Appears in: `PromiseReleased.reason`, REST `Promise.releaseReason`.

| Value | Meaning |
| --- | --- |
| `HOLD_EXPIRED` | The capacity hold expired before the order was placed (ReleaseExpiredHolds). |

**`OfferConstraint`**: Why a requested tier has no offer.

Appears in: REST `OfferConstraint`.

| Value | Meaning |
| --- | --- |
| `DESTINATION_NOT_SERVED` | No delivery station serves the destination postal prefix. |
| `ITEM_QUANTITY_NOT_AVAILABLE` | No set of nodes can cover every requested line and quantity. |
| `PAST_ORDER_DEADLINE` | The tier's order deadline in the destination region has passed. |
| `DELIVERY_SLA_UNAVAILABLE` | No feasible path (cutoff, departures, delivery wave) reaches the destination inside the tier. For CONSOLIDATED also: the group has no STANDARD candidate to anchor the fastest window, or the chosen day is more than 14 local days from now or has no wave (ADR 0024). |
| `NODE_CAPACITY_EXHAUSTED` | A feasible path exists, but its pickup cutoff has no remaining capacity. |

### Reasons of `customer-ordering`

**`ShopperNoticeFamily`**: The family of fact a shopper notice was decided for (customer-ordering ADR 0017). One event per family occurrence, whatever the notifier.

Appears in: `ShopperNoticeDecided.family`.

| Value | Meaning |
| --- | --- |
| `DELAY_EXPECTED` | A promise revision moved the window later; the fact carries the revised deliverByLatest. |
| `ETA_WINDOW_ASSIGNED` | A day-of ETA window was assigned to a package of the group; the fact carries etaStart and etaEnd. |
| `DELIVERY_POINT_ADVISORY` | The delivery point of a package was flagged; the fact carries the flag reason. |
| `GROUP_SHIPPED` | The group became SHIPPED; the fact carries the group status. |
| `GROUP_DELIVERED` | The group became DELIVERED; the fact carries the group status. |
| `GROUP_LOST` | The group became LOST; the fact carries the group status. |
| `GROUP_RETURNED` | The group became RETURNED; the fact carries the group status. |
| `DISRUPTION_DELAY` | Unreleased: a group turned at risk because of a declared disruption. |

Branched on by `customer-returns` (`GROUP_SHIPPED`, `GROUP_DELIVERED`, `GROUP_LOST`, `GROUP_RETURNED`): the four terminal families set the status of the OrderGroupView row (the status of the fact wins over the family); GROUP_SHIPPED and GROUP_DELIVERED make the group authorizable. The other families are ignored.

**`ShopperNoticeNotifier`**: Who the notification policy names to deliver the notice. The network itself sends nothing.

Appears in: `ShopperNoticeDecided.notifier`, REST `NotificationPolicyRow.notifier`.

| Value | Meaning |
| --- | --- |
| `MARKETPLACE` | The storefront delivers the notice. |
| `SELLER` | The seller should deliver it; delivery is deferred, no seller consumer exists. |
| `NOBODY` | Drop the notice; the fact still flows. The default of every family (policy version 0). |

**`DeliveryChangeKind`**: Unreleased. What the shopper asked for; both resolve to a notBeforeDate.

Appears in: `DeliveryChangeRequested.kind`, `DeliveryChangeApplied.kind`, `DeliveryChangeRefused.kind`.

| Value | Meaning |
| --- | --- |
| `LATER_DAY` | Deliver on a later offered day. |
| `HOLD` | Hold the group some days. |

### Reasons of `order-sourcing`

**`FulfillmentReassignedReason`**: Why the candidate node of an assignment changed (ADR 0004; the model had left the vocabulary open).

Appears in: `FulfillmentReassigned.reason`.

| Value | Meaning |
| --- | --- |
| `REOPTIMISED` | Re-optimisation of a QUEUED assignment found a different best candidate. |
| `RELEASE_RECHECK` | The re-check against fresh read models at release time chose a different node. |
| `PURCHASE_ORDER_REJECTED` | The node rejected the purchase order; the next candidate takes over. |
| `PURCHASE_ORDER_EXPIRED` | The node did not acknowledge the purchase order in time; the next candidate takes over. |
| `PROMISE_REVISED` | A revised promise (PromiseRevised) changed the constraint and a QUEUED assignment moved to a new candidate. |
| `CONSOLIDATION_WITHDRAWN` | A consolidation merge was dissolved by a promise revision and the member, back in the queue, was re-searched and now has a different node (order-sourcing ADR 0015). |

**`FulfillmentLockReason`**: Why an assignment locked its path.

Appears in: `FulfillmentLocked.lockReason`, REST `Assignment.lockReason`.

| Value | Meaning |
| --- | --- |
| `PURCHASE_ORDER_ACCEPTED` | The node accepted the purchase order; vendor acceptance is the path lock (docs ADR 0005). |

**`FulfillmentUnsourceableReason`**: Why an assignment became UNSOURCEABLE.

Appears in: `FulfillmentUnsourceable.reason`.

| Value | Meaning |
| --- | --- |
| `NO_CANDIDATE` | The candidate set is empty under the promise constraint and the node exclusions. |
| `NODE_REFUSED` | The last candidate refused (rejected or expired) and no other candidate is left. |

**`ExcludedNodeReason`**: Why a node is excluded from an assignment. A rejection is written REJECTED followed by a colon and the vendor's reason code when there is one.

Appears in: `FulfillmentUnsourceable.excludedNodes`, REST `ExcludedNode.reason`.

| Value | Meaning |
| --- | --- |
| `REJECTED` | The node rejected the purchase order; the text continues with the vendor's reasonCode (see the vendor-connectivity RejectReason vocabulary). |
| `EXPIRED` | The node did not acknowledge the purchase order before its deadline. |

**`FulfillmentCancelRefusedReason`**: Why a cancel request was refused.

Appears in: `FulfillmentCancelRefused.reason`.

| Value | Meaning |
| --- | --- |
| `CANCEL_AFTER_LOCK` | The cancel request arrived after the assignment locked; the vendor ships and the shopper's path is a return. |
| `CANCEL_WHILE_MERGED` | The assignment is a member of a live consolidation merge that has not locked yet; the merge stays intact and the cancel can be retried after the carrier's lock or after the merge is dissolved (order-sourcing ADR 0015). |

**`FulfillmentReleaseWithdrawnReason`**: Why order-sourcing took a published release back. A member cancel never withdraws (it is refused), so there is one value.

Appears in: `FulfillmentReleaseWithdrawn.reason`.

| Value | Meaning |
| --- | --- |
| `PROMISE_REVISED` | A promise revision moved the delivery window of a member so that the merged eta no longer fits; the merge is dissolved and the issued purchase order is cancelled by vendor-connectivity, which carries the value as opaque text and does not branch on it. |

**`AssignmentsDeconsolidatedReason`**: Why a consolidation merge was dissolved.

Appears in: `AssignmentsDeconsolidated.reason`.

| Value | Meaning |
| --- | --- |
| `PROMISE_REVISED` | A promise revision of a RELEASED member excluded the merged eta; the release is withdrawn first (FulfillmentReleaseWithdrawn). |
| `PURCHASE_ORDER_REJECTED` | The vendor rejected the carrier's purchase order; every member is re-searched on its own with the node excluded, and no withdraw is raised because the vendor holds the terminal state. |
| `PURCHASE_ORDER_EXPIRED` | The vendor did not acknowledge the carrier's purchase order in time; every member is re-searched on its own with the node excluded, and no withdraw is raised. |

**`ReleaseOutcome`**: What the node answered to a release, or WITHDRAWN when order-sourcing took the release back.

Appears in: REST `ReleaseOutcome`, REST `Release.outcome`.

| Value | Meaning |
| --- | --- |
| `PENDING` | Released and not yet answered. |
| `ACCEPTED` | The node accepted; the assignment locks. |
| `REJECTED` | The node rejected; Release.reasonCode holds the vendor's code. |
| `EXPIRED` | The node did not answer before its deadline. |
| `WITHDRAWN` | Order-sourcing took the release back because the consolidation merge it belonged to was dissolved (order-sourcing ADR 0015); it is not an answer from the node. |

### Reasons of `vendor-connectivity`

**`RejectReason`**: Why a vendor node rejected a purchase order. Required when the decision is REJECT.

Appears in: `PurchaseOrderRejected.reasonCode`, REST `RejectReason`, REST `Acknowledgement.reasonCode`.

| Value | Meaning |
| --- | --- |
| `OUT_OF_STOCK` | The node cannot cover the ordered quantity. |
| `UNKNOWN_LISTING` | The node does not know the ordered listing. |
| `CANNOT_MEET_SHIP_BY` | The node cannot hand the package over by the required ship-by instant. |
| `DISCONTINUED` | The item is discontinued at the node. |

### Reasons of `linehaul-transportation`

**`BookingFailedReason`**: Why a package could not be booked on a departure (ADR 0002 A14); the value is the reason of the first failure.

Appears in: `BookingFailed.reason`.

| Value | Meaning |
| --- | --- |
| `DEPARTURE_UNKNOWN` | The departure named by the lock is not known to the service. |
| `DEPARTURE_CANCELLED` | The departure is CANCELLED. |
| `DEPARTURE_CLOSED` | The departure is no longer SCHEDULED, or its cutoff has passed. |
| `DEPARTURE_FULL` | The departure has no remaining capacity. |

**`ContainerKind`**: Unreleased. The physical kind of a container.

Appears in: `ContainerClosed.kind`.

| Value | Meaning |
| --- | --- |
| `BAG` | A bag. |
| `CAGE` | A cage. |
| `PALLET` | A pallet. |

### Reasons of `last-mile-delivery`

**`DeliveryAttemptOutcome`**: The result of one delivery attempt of one package. A FAILED attempt carries a failureReason of free text, which is not listed here; the optional category is the DeliveryAttemptOutcomeDetail vocabulary below.

Appears in: `DeliveryAttempted.outcome`, REST `Outcome`, REST `Attempt.outcome`.

| Value | Meaning |
| --- | --- |
| `DELIVERED` | The package was handed over. |
| `COLLECTED` | A return-pickup package was collected at the stop. Valid only for a package inducted as a PICKUP; it carries no failureReason and no outcomeDetail and is a terminal success. Dormant until a PICKUP is inducted (last-mile-delivery ADR 0017). |
| `FAILED` | The package was not handed over; failureReason is required. |

Branched on by `shipping-and-tracking` (`DELIVERED`, `FAILED`): DELIVERED becomes a DELIVERED scan; any other outcome becomes a DELIVERY_FAILED scan.

**`DeliveryAttemptOutcomeDetail`**: The optional category of an attempt, reported by the driver client and dormant until one does (last-mile-delivery ADR 0014). Empty means not reported (a legacy client), which is not the same as OTHER; a detail never replaces failureReason. FAILED carries NOT_HOME, ACCESS_PROBLEM or OTHER; DELIVERED carries SAFE_PLACE_USED; any other pairing is 422 validation-failed. Only NOT_HOME and ACCESS_PROBLEM count as failures on the DeliveryPointProfile.

Appears in: `DeliveryAttempted.outcomeDetail`, REST `OutcomeDetail`, REST `RecordAttemptRequest.outcomeDetail`, REST `Attempt.outcomeDetail`.

| Value | Meaning |
| --- | --- |
| `NOT_HOME` | Failed: nobody was at the point to receive the package. A counted failure. |
| `ACCESS_PROBLEM` | Failed: the point could not be reached or entered. A counted failure. |
| `SAFE_PLACE_USED` | Delivered: the package was left in an agreed safe place. |
| `OTHER` | Failed: a category outside the closed list. Tallied, never counted as a strike. |

**`RouteReleasedReason`**: Why a PLANNED route was released.

Appears in: `RouteReleased.reason`.

| Value | Meaning |
| --- | --- |
| `PARTNER_DEACTIVATED` | The partner of the route was deactivated. |

**`RouteUncoveredReason`**: Unreleased. Why no partner took the route.

Appears in: `RouteUncovered.reason`.

| Value | Meaning |
| --- | --- |
| `EXHAUSTED` | Every ranked partner declined or let the offer expire. |
| `WINDOW_CLOSED` | The wave's delivery window ended first. |

**`DeliveryHoldRefusedReason`**: Unreleased. Why a package could not be held.

Appears in: `DeliveryHoldRefused.reason`.

| Value | Meaning |
| --- | --- |
| `ALREADY_AT_STATION` | The package had already arrived at the station. |
| `DATE_PASSED` | The requested date had already passed at the station. |

### Reasons of `shipping-and-tracking`

**`PackageExceptionReason`**: Why a package exception was raised (ADR 0002 A30: the only reason; a failed delivery attempt is not an exception).

Appears in: `PackageExceptionRaised.reason`.

| Value | Meaning |
| --- | --- |
| `NO_SCAN` | No applied scan inside the silence window of the journey's leg (ExceptionOnSilence); raised once per silence. |

### Reasons of `node-performance`

**`FastTierGoverned`**: The tiers whose eligibility node-performance judges; raised only when the node's flag flips, one event per tier with the same changedAt, in the same transaction as the scorecard save (outbox). No event for the initial ELIGIBLE state: a consumer that never saw one treats the node as eligible.

Appears in: `NodeTierEligibilityChanged.tier`.

| Value | Meaning |
| --- | --- |
| `SAME_DAY` | Governed by the same eligibility flag as NEXT_DAY. |
| `NEXT_DAY` | Governed by the same eligibility flag as SAME_DAY. |

Branched on by `delivery-promise` (`SAME_DAY`, `NEXT_DAY`): Filters the node out of the tier's candidates while ineligible; any other tier value is ignored and counted (delivery-promise ADR 0022).

**`ObservationKind`**: The measured outcomes a scorecard counts, stored per node and keyed by the CloudEvents id of the source event (ADR 0002 A2).

Appears in: stored by `NodeScorecard`.

| Value | Meaning |
| --- | --- |
| `ACK_ACCEPTED` | The node accepted a purchase order (PurchaseOrderAccepted). |
| `ACK_REJECTED` | The node rejected a purchase order (PurchaseOrderRejected). |
| `ACK_EXPIRED` | The node did not acknowledge a purchase order in time (PurchaseOrderExpired). |
| `HANDOVER` | A package entered the network (PackageHandedOver); on time when not after requiredShipBy. |
| `PROMISE_KEPT` | A promise on the node was kept (PromiseKept). |
| `PROMISE_BROKEN` | A promise on the node was broken for a node-attributable cause (PromiseBroken, see PromiseBrokenCause). |
| `FEED_APPLIED` | An inventory feed of the node was applied (InventoryFeedApplied); the gaps between feeds give the freshness metric. |

### Reasons of `seller-inbound`

**`InboundShipmentStatus`**: How a shipment closed after the vendor's carton-level receipt.

Appears in: `InboundShipmentReceived.status`.

| Value | Meaning |
| --- | --- |
| `CLOSED` | Every carton has a final status and nothing differs from the manifest. |
| `CLOSED_WITH_DISCREPANCY` | At least one carton or quantity differs from the manifest; each difference is also published as InboundDiscrepancyRecorded. |

**`CartonReceiptStatus`**: The vendor's per-carton receipt status, reported on the receipt and carried on the shipment's closing event.

Appears in: `InboundShipmentReceived.cartons(sscc, status)`.

| Value | Meaning |
| --- | --- |
| `RECEIVED` | The carton was received. |
| `MISSING` | A manifest carton was not received. |
| `UNEXPECTED` | A carton was received that the manifest does not list. |
| `DAMAGED` | A carton was received damaged. |

**`PlacementOption`**: Who splits an inbound plan (seller-inbound ADR 0015).

Appears in: `InboundPlanConfirmed.placementOption`, REST `PlacementOption`.

| Value | Meaning |
| --- | --- |
| `SELLER_SPLIT` | The default: everything goes to the destination the seller picked. |
| `NETWORK_SPLIT` | The destination is an ACTIVE inbound cross-dock and the plan records a redistribution of its eaches across the region's fulfilment centres; nothing downstream executes it. |

**`ComplianceTier`**: The tier of a seller's compliance scorecard: the worst of three signals over the window (seller-inbound ADR 0005 A3). The monthly capacity gate reads it as the seller's allocation factor (seller-inbound ADR 0015); nothing else acts on it.

Appears in: REST `SellerScorecard.complianceTier`.

| Value | Meaning |
| --- | --- |
| `GOOD` | No signal reaches WATCH, or nothing was observed in the window. |
| `WATCH` | Receipt accuracy below 0.98, or at least 0.5 discrepancies per shipment, or at least one compliance violation. |
| `AT_RISK` | Receipt accuracy below 0.90, or at least 2.0 discrepancies per shipment, or at least five compliance violations. |

### Reasons of `customer-returns`

**`ReturnReason`**: Why the shopper returns the group. An enum, never free text.

Appears in: `ReturnAuthorized.reason`, REST `AuthorizeReturnRequest.reason`, REST `ReturnAuthorization.reason`.

| Value | Meaning |
| --- | --- |
| `DEFECTIVE` | The item does not work or arrived broken. |
| `NOT_AS_DESCRIBED` | The item differs from what the listing described. |
| `WRONG_ITEM` | A different item than the one ordered arrived. |
| `NOT_NEEDED` | The shopper no longer wants the item. |
| `OTHER` | None of the other codes; no text accompanies it. |

**`ReturnDisposition`**: What happens to the goods, decided by this context at authorization and never chosen by the caller.

Appears in: `ReturnAuthorized.disposition`, REST `ReturnAuthorization.disposition`.

| Value | Meaning |
| --- | --- |
| `KEEP` | Returnless: the shopper keeps the goods; no destination, no label, the authorization closes at once. |
| `NEAREST_RETURNS_CENTER` | The goods go to the ACTIVE returns centre of the region of the group's destination prefix. |
| `ORIGIN_NODE` | The goods go back to the node that fulfilled the group, named by a sourcing fact. |

**`ReturnMethod`**: How the shopper hands the package back.

Appears in: `ReturnAuthorized.method`, REST `AuthorizeReturnRequest.method`, REST `ReturnAuthorization.method`.

| Value | Meaning |
| --- | --- |
| `DROP_OFF` | The shopper hands the labelled package to the carrier; the default. |
| `PICKUP` | A doorstep pickup inside the declared window; never KEEP. Recorded only: the pickup leg is not run yet. |

**`ReturnAuthorizationState`**: The state of a return authorization on the REST view.

Appears in: REST `ReturnAuthorization.state`.

| Value | Meaning |
| --- | --- |
| `AUTHORIZED` | The return is authorized and open: labels may be linked, an outcome may arrive, the shopper may cancel. |
| `IN_TRANSIT` | The package is on its way back. No use case sets it yet. |
| `RECEIVED` | A returns centre graded the return; terminal. |
| `CLOSED_KEEP` | A returnless KEEP, closed at authorization; terminal. |
| `CANCELLED` | Cancelled by the shopper or by the lazy expiry; terminal. |
| `PICKUP_FAILED` | The doorstep pickup was given up; reserved, no use case sets it yet. |

**`ReturnOutcome`**: The outcome a completed return was closed with. One value; offer-availability does not read it.

Appears in: `ReturnCompleted.outcome`.

| Value | Meaning |
| --- | --- |
| `RECEIVED` | The returns centre received and graded the authorized lines. |

**`ReturnCancelReason`**: Why an authorization was cancelled.

Appears in: `ReturnCancelled.reason`.

| Value | Meaning |
| --- | --- |
| `SHOPPER_REQUESTED` | The shopper cancelled while the authorization was AUTHORIZED. |
| `EXPIRED` | The authorization passed its expiry and was cancelled on the next touch. |

Contexts that own no closed reason vocabulary (their reason fields, if any, are free text): `partner-onboarding`.

