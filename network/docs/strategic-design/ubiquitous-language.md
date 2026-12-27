---
id: ubiquitous-language
title: Ubiquitous Language
sidebar_label: Ubiquitous Language
description: "Every term of the retail-network domain, the context that owns it, and its code identifier; with the translation to the warehouse-systems fleet vocabulary."
---

# Ubiquitous Language

:::info[Generated from the model]
This page is generated from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml) by `network/scripts/gen_pages.py`. Edit the model, then regenerate; CI fails when the page and the model disagree.
:::


Each term belongs to the context that owns its meaning. Where the same word
appears in two contexts with two meanings, both are listed. Code identifiers
are the proposed Go package and type names. Each context's own
[ubiquitous-language page](/network/contexts) adds usage notes.

| Term | Context | Definition | Code identifier |
| --- | --- | --- | --- |
| **Ack Window / ackBy** | `vendor-connectivity` | The deadline for the acknowledgement. | `po.PurchaseOrder.AckBy` |
| **Acknowledgement** | `vendor-connectivity` | The vendor's single, whole-order accept or reject. | `po.AckDecision` |
| **Availability Basis** | `offer-availability` | Why the node gave that number: PHYSICAL stock, THROUGHPUT_CONSTRAINED by its capacity before the next cutoff, or UNKNOWN. | `listing.Basis` |
| **Available Quantity** | `offer-availability` | What a node claims it can ship now for one listing. | `listing.Availability.AvailableQty` |
| **Book Share** | `delivery-promise` | The number of orders a promise book may hold for one pickup cutoff: the node's declared limit for the window, scaled by the policy's capacitySharePercent, at least 1. | `book.Capacity.Share` |
| **Break Case** | `seller-inbound` | Opening a sealed case at a vendor node to release its eaches. A vendor-node operation, not a network event; quantities stay in eaches. | `(vendor node operation, not modelled)` |
| **Calibration Buffer** | `delivery-promise` | The minutes a quote adds to its arrival, learned from the lateness of this service's own judged promises in the same segment; one-sided and capped. | `search.Calibration.BufferMinutes` |
| **Capacity Allocation** | `seller-inbound` | The cubic decimetres a seller's DRAFT and CONFIRMED plans of one calendar month promise to one node. Bookkeeping kept by the use cases, not an aggregate and not an event. | `capacity.Allocation` |
| **Capacity Band** | `delivery-promise` | AMPLE, TIGHT or SCARCE: how full the promise book behind an offer's window is at quote time (under 60%, 60% to under 85%, 85% and over of its share). A signal, never a price. | `shared.CapacityBand` |
| **Capacity Hold** | `delivery-promise` | A provisional reservation on a promise book released if the order is not placed in time. | `book.Capacity.Provisional` |
| **Carbon Estimate** | `order-sourcing` | The estimated carbon footprint of a candidate path in planner-declared grams of CO2e: the per-unit lane emissions of every departure traversed plus the final wave's per-stop emission. Recorded beside the money estimate and never used to rank; absent on the wire when a component was not declared. | `assignment.Candidate.EstimatedCo2eGrams` |
| **Carrier** | `order-sourcing` | The QUEUED assignment whose release is due and which carries a consolidation merge: one purchase order, one label and one tracking number carry its id. | `assignment.Assignment.Members` |
| **Carrier Event** | `shipping-and-tracking` | A carrier's report on a package it carries, received on POST /carrier-events through an inbound translation layer and applied as a scan; statuses PICKED_UP, IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED and DELIVERY_FAILED. No carrier writes to a network topic. | `journey.CarrierEvent` |
| **Carrier Option** | `node-topology` | A carrier declared on a CARRIER_HANDOFF service area: carrier id, handoff node, cost per package and transit minutes. | `servicearea.CarrierOption` |
| **Carton** | `seller-inbound` | One physical outer carton of a shipment, identified by an SSCC and holding the contents it declares. | `inboundshipment.Carton` |
| **Case Pack** | `seller-inbound` | The quantity of eaches in one case of an item (unitsPerPack). Fixed by the case's GTIN; a different quantity needs a different GTIN. | `catalog.PackLevelDef.UnitsPerPack` |
| **Catalog Item** | `offer-availability` | The network's own entry for a product, independent of who ships it. | `catalog.Item` |
| **Checkout** | `customer-ordering` | The act of turning a cart into a customer order, promising every group. | `order.PlaceOrder` |
| **Chosen Delivery Day** | `customer-ordering` | The local calendar date a shopper picked for a CONSOLIDATED group, stored on the group at placement. | `order.GroupPromise.ChosenDeliveryDay` |
| **Chosen Delivery Day** | `delivery-promise` | The local calendar date of the destination station the shopper wants a CONSOLIDATED order delivered on; a day before the fastest window is moved up to it. | `search.Input.ConsolidatedDay` |
| **Collection** | `shipping-and-tracking` | The shopper picking the package up at a pickup point: the journey becomes READY_FOR_COLLECTION when the wave deposits it and COLLECTED at pickup; an uncollected package returns to sender at its holdUntil. | `journey.PackageJourney` |
| **Confidence** | `delivery-promise` | The observed share of a segment's judged promises that were within the quote's buffer; present only with enough judgements, absence means unknown. | `search.Calibration.Confidence` |
| **Consolidated Tier** | `delivery-promise` | The opt-in fifth tier: a delivery on a day the shopper chooses, at or after the fastest feasible window, so the network can merge the order with others. Quoted only when requested. | `shared.TierConsolidated` |
| **Consolidation Eligible** | `delivery-promise` | True when the chosen day leaves the network at least one local day after the fastest window to merge the order with others, false when the day is that window itself; it never says another order exists. | `search.Candidate.ConsolidationEligible` |
| **Consolidation Key** | `customer-ordering` | An opaque keyed hash of one shopper and one ship-to, derived here and carried on the placed order so order-sourcing can merge the groups of one stop without seeing the address; absent means the order never merges. | `order.ConsolidationKey` |
| **Consolidation Merge** | `order-sourcing` | The carrier and its followers released as one; it exists only from release until the lock or until it is dissolved. | `sourcing.Merge` |
| **Container** | `linehaul-transportation` | Unreleased: a bag, cage or pallet for one station, loaded with one scan. | `container.Container` |
| **Customer Order** | `customer-ordering` | What the shopper bought, with a promise per shipment group. | `order.CustomerOrder` |
| **Cutoff** | `node-topology` | A local time by which a node declares packages are ready to be handed over; the network schedules one pickup departure per cutoff. | `node.CutoffSlot` |
| **Day-of Delivery Window** | `customer-ordering` | The at-most-two-hours window consumed from shipping-and-tracking and stored on the tracking package row (a read-model fact, never an order fact). Shown on the tracking view only while the package is OUT_FOR_DELIVERY and the window was assigned at or after the last scan; never clipped to the promised window, and never touching the promise. | `readmodel.Package.EtaStart` |
| **Day-of ETA Window** | `shipping-and-tracking` | The at-most-two-hours delivery window consumed from last-mile-delivery at route start and stored on the journey (etaStart, etaEnd, etaAssignedAt). Not a scan: it never moves the state, and it shows on the journey view only while EtaCurrent holds (OUT_FOR_DELIVERY, assigned at or after the last applied scan). | `journey.PackageJourney` |
| **Declared vs Measured** | `node-performance` | What a vendor says (profile) against what the network observes (scorecard). | `(principle)` |
| **Default Outbound Lane** | `linehaul-transportation` | The lane a pickup departure uses, chosen by linehaul-transportation among the node's open ground lanes (sort centre first, then shortest nominal transit, then lowest lane id); node-topology declares none. | `schedule.DefaultOutboundLane` |
| **Deliver-By Window** | `delivery-promise` | deliverByEarliest..deliverByLatest shown to the customer. | `promise.PromiseTerms` |
| **Delivery Attempt** | `last-mile-delivery` | One try to hand a package over: DELIVERED or FAILED with a reason, and an optional outcomeDetail category the driver client reports (ADR 0014). | `route.Attempt` |
| **Delivery Change** | `customer-ordering` | Unreleased: a shopper's request to move one shipment group to a later day or hold it, REQUESTED then APPLIED or REFUSED. | `order.DeliveryChange` |
| **Delivery Hold** | `last-mile-delivery` | Unreleased: a not-before date on a package that has not arrived, which wave placement honours. | `delivery hold (delivery_holds)` |
| **Delivery Mode** | `node-topology` | How a service area is served: NETWORK_ROUTE by the network's own routes, or CARRIER_HANDOFF by a declared carrier that picks up at the handoff node. The carrier operates a delivery mode, never a node. | `servicearea.DeliveryMode` |
| **Delivery Offer** | `delivery-promise` | A quoted delivery window for an item, quantity, destination and tier, valid until it expires. | `offer.DeliveryOffer` |
| **Delivery Point Profile** | `last-mile-delivery` | The learning record of one delivery point (an opaque stop key, never an address): outcome tallies and counted-failure strikes. Two counted failures inside 60 days flag the point; the flag changes no route, no ETA and no promise. | `deliverypoint.DeliveryPointProfile` |
| **Delivery Service Partner (DSP)** | `last-mile-delivery` | An independent delivery business working for a station. | `partner.DeliveryServicePartner` |
| **Delivery Wave** | `last-mile-delivery` | A station's dispatch slot: induct cutoff, delivery window and stop capacity. | `wave.DeliveryWave` |
| **Delivery-Point Advisory** | `customer-ordering` | The reason-and-flaggedAt pair shown on the tracking view while the package has not ended and its delivery point is flagged (two counted failed attempts). A code for the storefront to word: not an address change, not delivery instructions, not a notification. | `readmodel.Package.PointFlagReason` |
| **Delivery-Point Flag** | `shipping-and-tracking` | The pointFlagReason and pointFlaggedAt stored on each journey of a flagged delivery point (consumed from last-mile-delivery without the stop key) and republished per package by orderId. Not a scan; there is no cleared event, so it ends when the package ends. | `journey.PackageJourney` |
| **Departure** | `linehaul-transportation` | One scheduled trip on a lane with a cutoff and a capacity. | `departure.Departure` |
| **Disposition** | `customer-returns` | What happens to the returned goods: KEEP, NEAREST_RETURNS_CENTER or ORIGIN_NODE. Decided by the context at authorization, never by the caller. | `returnauthorization.Disposition` |
| **Disruption** | `node-topology` | A declared forecast that part of the network will run late for a span: a scope of nodes, lanes and regions and an expected delay. | `disruption.Disruption` |
| **Each** | `seller-inbound` | The lowest packaging level, intended for individual resale and the unit of every quantity in the network's ledgers. | `catalog.PackLevel.EACH` |
| **EAN** | `seller-inbound` | A 13-digit GTIN as printed on a consumer unit. Treated as a GTIN input like any other length. | `gs1.GTIN` |
| **Effective Cost** | `order-sourcing` | The estimated cost of a candidate plus the policy's cross-region surcharge; the leading key of the comparator. | `sourcing.Option.EffectiveCostCents` |
| **Fast-Tier Eligibility** | `delivery-promise` | Whether a node may be offered SAME_DAY and NEXT_DAY, as decided by node-performance and held locally; a missing row means eligible. | `NodeTierEligibility` |
| **Fast-Tier Eligibility** | `node-performance` | Whether a node may be offered SAME_DAY and NEXT_DAY: suspended when the graded 7-day on-time handover rate falls below 0.90, reinstated after three successive recompute days at 0.95 or more. | `scorecard.FastTierEligibility` |
| **Follower** | `order-sourcing` | A QUEUED assignment absorbed into a carrier's release; it keeps its own events and locks, ships and delivers with the carrier. | `assignment.Assignment.ConsolidatedInto` |
| **Fulfillment Assignment** | `order-sourcing` | The decision of which node and path fulfil one shipment group. | `assignment.FulfillmentAssignment` |
| **Full Feed** | `offer-availability` | A feed that is the complete truth for its node; omitted listings become zero. | `feed.InventoryFeed.FullUpdate` |
| **Grade** | `node-performance` | A, B, C or D; PROVISIONAL below the observation minimum. | `scorecard.Grade` |
| **Graded Outcome** | `customer-returns` | What a returns centre reports for a return: per item, how many units are restockable and how many unsellable. | `returnauthorization.OutcomeLine` |
| **GTIN** | `seller-inbound` | The global trade item number identifying an item at one packaging level. Stored as 14 digits, zero-left-padded; accepted as 8, 12, 13 or 14 digits with a valid check digit. | `gs1.GTIN` |
| **Handicap** | `delivery-promise` | The scorecard-driven delay applied to a node's shipBy. | `promise.ScorecardHandicap` |
| **Handling Time** | `node-topology` | Declared time from order release to a package ready for handover. | `node.OperationalProfile.HandlingTime` |
| **Handover** | `shipping-and-tracking` | The instant a vendor node's package enters the network. | `journey.HandedOver` |
| **Hold Deadline** | `delivery-promise` | The instant from which a promise book accepts no new hold: the pickup cutoff minus the node's handling time. | `book.BookTimes.HoldDeadline` |
| **Hysteresis** | `node-performance` | The gap between the suspension bar (0.90) and the reinstatement bar (0.95), with the three-day streak, that stops a node at the boundary from flapping. | `scorecard.FastTierEligibility` |
| **Inbound Limits** | `node-topology` | A receiving node's declared carton weight and size limits, whether it accepts pallets, whether it requires an SSCC on every carton and, optionally, the inbound volume it accepts per calendar month. | `node.OperationalProfile.Inbound` |
| **Inbound Plan** | `seller-inbound` | A seller's declaration, in eaches, of what it will send to one node and with which packing option. | `inboundplan.Plan` |
| **Inbound Receipt** | `vendor-connectivity` | A vendor's carton-level report of what arrived for one inbound shipment: per SSCC a status, the eaches received per GTIN and any compliance codes. | `inbound.Receipt` |
| **Inbound Shipment** | `seller-inbound` | One physical consignment of a plan to a node: its cartons, labels and receipt outcome. | `inboundshipment.Shipment` |
| **Induction** | `last-mile-delivery` | Placing an arrived package into a wave. | `wave.InductPackage` |
| **Inner Pack** | `seller-inbound` | An intermediate package of several eaches of one item. In the model but not used by any flow in the first version. | `catalog.PackLevel.INNER` |
| **Inventory Feed** | `offer-availability` | One vendor submission of availability for one node, full or partial. | `feed.InventoryFeed` |
| **Label** | `vendor-connectivity` | labelRef + trackingNumber + carrier; never the address. | `po.Label` |
| **Lane** | `node-topology` | A directed, mode-specific connection between two nodes. | `lane.Lane` |
| **Lane** | `partner-onboarding` | One way of working with the network asked for on an application: SELLER or VENDOR. | `partnerapplication.Lane` |
| **Lane Cost** | `node-topology` | The planner's declared marginal cost of moving one package-unit across a lane on one departure, in integer cents (0 to 10000000), with no currency field. A declaration, never a quote, an invoice or a measurement; 0 is legal, and a lane never declared on also reads 0 but publishes nothing. | `lane.Lane.CostPerUnitCents` |
| **Lane Emission** | `node-topology` | The planner's declared carbon emission of moving one package-unit across a lane on one departure, in grams of CO2-equivalent (0 to 10000000). A declaration, never a measurement; 0 is legal, and a lane never declared on also reads 0 but publishes nothing. | `lane.Lane.EmissionPerUnitG` |
| **Lane Schedule** | `linehaul-transportation` | The weekly template that generates a lane's departures. | `schedule.LaneSchedule` |
| **Last Mile** | `last-mile-delivery` | From the delivery station to the customer's door. | `(context)` |
| **Late Ack Rate** | `node-performance` | Share of purchase orders acknowledged in the last 10% of the window or expired. | `scorecard.Metrics.LateAckRate` |
| **Listing** | `offer-availability` | A catalogue item offered from one node. | `listing.Listing` |
| **Load** | `linehaul-transportation` | The packages consolidated onto one departure. | `load.Load` |
| **Logistic Unit** | `seller-inbound` | Any combination of items packed for transport or storage and identified by an SSCC, such as a carton or a pallet. | `inboundshipment.Carton` |
| **Master Carton** | `seller-inbound` | An outer carton holding one case: identical sellable units of one item, labelled with an SSCC. A HOMOGENEOUS_CASE carton in the model. | `inboundshipment.Carton (kind HOMOGENEOUS_CASE)` |
| **Middle Mile** | `linehaul-transportation` | Transport between nodes: vendor node to sortation centre, sortation centre to delivery station, air. | `(context)` |
| **Misroute** | `linehaul-transportation` | Unreleased: a refused scan of a package into a container or load that does not lead to its station. | `misroute.Misroute` |
| **Mixed Carton** | `seller-inbound` | A carton holding more than one item. It has no pack GTIN: it is a logistic unit identified by its SSCC and carton manifest only. | `inboundshipment.Carton (kind MIXED)` |
| **Monthly Capacity Gate** | `seller-inbound` | The check at plan creation that a seller's reserved volume plus the plan's volume stays within the node's declared monthly volume times the seller's tier factor. It applies only when both sides are known; otherwise the plan is allowed and recorded as not enforced. | `capacity.Check` |
| **Node** | `node-topology` | One physical building of the network, of exactly one node type. | `node.Node` |
| **Node Operator** | `node-topology` | Who runs the building: NETWORK, a VENDOR, or a PARTNER (a pickup-point operator, RN-0011). | `node.Operator` |
| **Node Type** | `node-topology` | FULFILLMENT_CENTER, INBOUND_CROSS_DOCK, RETURNS_CENTER, SORTATION_CENTER, DELIVERY_STATION, AIR_HUB or PICKUP_POINT. | `node.Type` |
| **Notice Family** | `customer-ordering` | The kind of fact a shopper notice is decided for: a delay, a day-of ETA window, a delivery-point advisory, or a group becoming shipped, delivered, lost or returned. | `notice.Family` |
| **Notification Policy** | `customer-ordering` | The versioned document that names, for each notice family, who notifies the shopper: the marketplace, the seller or nobody. Version 0 names nobody for every family; each publish is the whole document and creates the next version. | `notice.Policy` |
| **Notifier** | `customer-ordering` | Who the notification policy names to deliver a notice: MARKETPLACE, SELLER or NOBODY. An instruction to the side that delivers; the network sends nothing. | `notice.Notifier` |
| **On-Time Handover Rate** | `node-performance` | Share of packages handed over before requiredShipBy. | `scorecard.Metrics.OnTimeHandoverRate` |
| **Operational Profile** | `node-topology` | The node's declared operating hours, cutoffs, handling time, throughput cap and time zone, versioned by profileRevision. | `node.OperationalProfile` |
| **Order Group View** | `customer-returns` | The local, event-fed copy of an order group's status, destination postal prefix and placed lines; the only source of whether a group may be returned. | `network.OrderGroup` |
| **Origin Node** | `customer-returns` | The node that fulfilled the group, named by the sourcing lock fact; the fallback destination of a return. | `network.GroupOrigin` |
| **Owner / Seller of Record** | `seller-inbound` | Whose stock it is. On the network ownerRef equals the sellerId; stock, listings and reservations are segregated by it. | `seller.ID (shared.ValidOwnerRef)` |
| **Owner Reference** | `offer-availability` | The opaque ownerRef on a listing: the seller of record of the stock. Empty means the vendor's own stock. | `listing.OwnerRef` |
| **Owner Suspended** | `offer-availability` | The suppression cause of a listing whose seller is suspended; the lowest of the three causes. | `listing.ReasonOwnerSuspended` |
| **Pack Level** | `offer-availability` | One of EACH, INNER, CASE or PALLET. A level other than EACH knows its child level's GTIN and how many of it it holds. | `catalog.PackLevel` |
| **Package Journey** | `shipping-and-tracking` | The customer-visible timeline of one package. | `journey.PackageJourney` |
| **Packaging Hierarchy** | `offer-availability` | The pack levels of one catalogue item (each, inner pack, case, pallet), each with its own GTIN and a fixed content quantity. Quantities stay in eaches. | `catalog.PackagingHierarchy` |
| **Packing Option** | `seller-inbound` | INDIVIDUAL (eaches packed freely) or CASE_PACKED (cartons are case packs of a declared CASE level). | `inboundplan.PackingOption` |
| **Partner Application** | `partner-onboarding` | One company's request to work with the network as a seller, a vendor or both, with its review and decision. | `partnerapplication.Application` |
| **Partner ID** | `partner-onboarding` | The account id the applicant asks for; after approval it is the sellerId or vendorId. | `partnerapplication.PartnerID` |
| **Path Lock** | `order-sourcing` | The point after which an assignment never changes node: the vendor's acceptance. | `assignment.Lock` |
| **Pickup Departure** | `linehaul-transportation` | The departure that collects packages at a vendor node at one of its declared cutoffs. | `departure.KindPickup` |
| **Pickup Point** | `node-topology` | A PICKUP_POINT node (a staffed point or a locker) the shopper collects a package from: one stop of its serving delivery station's route, a checkout destination with no address, never a lane endpoint. | `node.Type` |
| **Placement Fee Basis** | `seller-inbound` | The recorded basis of a NETWORK_SPLIT plan (month, declared volume, recipient nodes) for a future settlement context. Never a charge. | `inboundplan.FeeBasis` |
| **Placement Option** | `seller-inbound` | Who splits an inbound plan: SELLER_SPLIT (the seller picks one destination, the default) or NETWORK_SPLIT (the plan goes to an inbound cross-dock and records a redistribution across the region's fulfilment centres). | `inboundplan.PlacementOption` |
| **Predicted Late** | `delivery-promise` | The at-risk reason of a confirmed promise whose witness-path departure is past its expected arrival with no arrival seen. | `promise.ReasonPredictedLate` |
| **Promise** | `delivery-promise` | The network's commitment of a delivery window for one shipment group. | `promise.Promise` |
| **Promise Basis** | `delivery-promise` | SCHEDULED (from real departures and waves), MEASURED (a leg stretched by its measured P-serviceLevel transit, ADR 0014) or NOMINAL (STANDARD tier from nominal lane times). | `promise.Basis` |
| **Promise Book** | `delivery-promise` | Capacity ledger of one node pickup cutoff on the promise side. | `book.PromiseBook` |
| **Promise Kept / Broken** | `delivery-promise` | The judgement at delivery against deliverByLatest. | `promise.Judgement` |
| **Purchase Order (PO)** | `vendor-connectivity` | The instruction to one vendor node to ship one shipment group in full by requiredShipBy. | `po.PurchaseOrder` |
| **Re-promise** | `delivery-promise` | Revising a confirmed promise to a later window when its path is no longer feasible. | `promise.Promise.Revise` |
| **Reassignment** | `order-sourcing` | Moving a group to another node after a refusal, or while still queued. | `assignment.Reassign` |
| **Redistribution** | `seller-inbound` | The recorded split of a NETWORK_SPLIT plan's eaches across at most three fulfilment centres of the destination's region. A fact, executed by nothing downstream. | `capacity.Split, inboundplan.RedistributionLine` |
| **Region** | `node-topology` | A largely self-sufficient partition of the network. | `region.Region` |
| **Release (to node)** | `order-sourcing` | Sending a group to one node; for a vendor node this issues a purchase order. | `assignment.Release` |
| **Required Ship-By** | `vendor-connectivity` | The pickup cutoff the PO must be ready for; the fleet calls it the CPT. | `po.PurchaseOrder.RequiredShipBy` |
| **Return Advice** | `vendor-connectivity` | A network return authorization as the vendor's work item: its lines and, as reverse labels are issued, their tracking numbers, addressed to the node that receives the return. AUTHORIZED until its outcome is recorded or the authorization is cancelled. | `ReturnAdviceView (vendor_return_advices)` |
| **Return Authorization** | `customer-returns` | The network's permission for a shopper to return one shipped or delivered order group, with the decided disposition and its state. | `returnauthorization.ReturnAuthorization` |
| **Return Method** | `customer-returns` | How the shopper hands the package back: DROP_OFF, or PICKUP with a window. | `returnauthorization.Method` |
| **Return Outcome** | `vendor-connectivity` | A vendor's graded report against a return advice: per item, the units that may be restocked and the units that may not. | `submission.KindReturnOutcome` |
| **Return Reason** | `customer-returns` | The enum code of why the group is returned; never free text. | `returnauthorization.Reason` |
| **Returnless Return (Keep)** | `customer-returns` | A return whose goods the shopper keeps, chosen when every price is known and the declared total is within the returnless threshold; no label and no movement. | `returnauthorization.KeepDisposition` |
| **Returnless Threshold** | `customer-returns` | The ceiling on the caller-declared total, 1500 cents, under which a return is returnless. | `returnauthorization.ReturnlessThresholdCents` |
| **Returns Network View** | `customer-returns` | The local, event-fed copy of the returns centres, the region of each postal prefix and the node that fulfilled each group. | `network.Node, network.PrefixAssignment, network.GroupOrigin` |
| **Reverse Label** | `customer-returns` | The carrier label of a return package, issued by shipping-and-tracking; this context keeps only its tracking number. | `ports.LabelIssuer` |
| **Reverse Label** | `shipping-and-tracking` | The label of one package of a customer return, issued for customer-returns: purpose RETURN, the return authorization id, no purchase order, no assignment and no package journey. Its stop key equals the outbound label's of the same order. | `label.ShippingLabel (Purpose RETURN)` |
| **Route** | `last-mile-delivery` | One van's ordered stops in one wave. | `route.Route` |
| **Route Offer** | `last-mile-delivery` | Unreleased: a time-limited offer of an unassigned route to one ranked partner. | `route.Offer` |
| **Scan** | `shipping-and-tracking` | One observation of a package at a node. | `journey.Scan` |
| **Scorecard** | `node-performance` | A node's measured performance over a rolling window, with a grade. | `scorecard.NodeScorecard` |
| **Seller** | `seller-inbound` | An organisation that sends its own stock to the network. Distinct from a Vendor, which operates fulfillment nodes. | `seller.Account` |
| **Service Area** | `node-topology` | The postal prefixes a delivery station serves, versioned per assignment, and how each prefix is delivered. | `servicearea.ServiceArea` |
| **Service Area** | `node-topology` | The postal prefixes one delivery station serves. | `servicearea.ServiceArea` |
| **Service Tier** | `delivery-promise` | SAME_DAY, NEXT_DAY, TWO_DAY, STANDARD or the opt-in CONSOLIDATED. | `promise.Tier` |
| **Serving Station** | `node-topology` | The delivery station that serves a pickup point; declared on the node and published on NodeRegistered. | `node.ServingStationRef` |
| **Ship-By** | `delivery-promise` | The pickup cutoff at the witness node the package must be ready for. | `promise.PromiseTerms.ShipBy` |
| **Ship-To** | `customer-ordering` | The delivery address; synthetic PII held only here. | `order.ShipTo` |
| **Ship-To Snapshot** | `shipping-and-tracking` | The encrypted copy of the ship-to address kept to print a label; never published and purged 30 days after the journey closes. | `label.ShipToSnapshot` |
| **Shipment Group** | `delivery-promise` | The lines of an order promised and shipped together from one node. | `promise.ShipmentGroup` |
| **Shipping Label** | `shipping-and-tracking` | What is printed on the package; the only artefact outside customer-ordering that carries the address. | `label.ShippingLabel` |
| **Shopper** | `customer-ordering` | The (synthetic) customer placing orders. | `shopper.Shopper` |
| **Shopper Notice** | `customer-ordering` | The decided fact that a notice family occurred for an order group, stamped with the notifier and the policy version and published as ShopperNoticeDecided; a fact, not a notification. | `notice.ShopperNoticeDecided` |
| **Sort Dwell** | `node-topology` | Declared minutes a package normally spends inside a sortation centre or air hub between arrival and departure; declared only by those node types. | `node.OperationalProfile.SortDwellMinutes` |
| **Sort Plan** | `linehaul-transportation` | The mapping of each delivery station to a departure and sort position at one sort node on one date. | `sortplan.SortPlan` |
| **Sourcing Policy** | `order-sourcing` | The operator's versioned lever over cross-region cost and consolidation: a surcharge in cents, a deviation percent and a cap on merged groups; version 0 is the default and changes nothing. | `policy.Policy` |
| **SSCC** | `seller-inbound` | The 18-digit serial shipping container code identifying one logistic unit. Unique network-wide, with a mod-10 check digit. | `gs1.SSCC` |
| **Stop** | `last-mile-delivery` | The packages of one route that share one stop key; wave capacity is counted in stops. | `route.Stop` |
| **Stop Cost** | `last-mile-delivery` | The planner's declared marginal cost of one delivery stop on a wave, in integer cents (0 to 10000000), with no currency field; per stop, never per package. A declaration, not a measurement; 0 is legal and an undeclared wave also reads 0. | `wave.DeliveryWave.CostPerStopCents` |
| **Stop Emission** | `last-mile-delivery` | The planner's declared marginal greenhouse emission of one delivery stop on a wave, in grams of CO2 equivalent (0 to 10000000); per stop, never per package. A declaration, not a measurement; 0 is legal and an undeclared wave also reads 0. | `wave.DeliveryWave.EmissionPerStopG` |
| **Stop ETA Window** | `last-mile-delivery` | The day-of delivery window of one stop of a started route: at most two hours, spread linearly over what is left of the wave's delivery window at the start instant. A deterministic spread, not a prediction; never retracted. | `route.StopEta` |
| **Stop Key** | `shipping-and-tracking` | An opaque keyed hash of the normalized ship-to address, put on the label event so last-mile-delivery can group packages into stops without ever receiving an address. | `label.StopKey` |
| **Submission / Transaction** | `vendor-connectivity` | An asynchronous vendor write and its outcome, reconciled by transactionId. | `submission.Submission` |
| **Throughput Cap** | `node-topology` | Declared maximum orders per time unit a node accepts. | `node.ThroughputCap` |
| **Tracking Number** | `shipping-and-tracking` | The network-wide unique id of one package. | `journey.TrackingNumber` |
| **Unexpected Line** | `customer-returns` | An outcome line the authorization never covered; recorded as a fact, never published and never restocked. | `requests.OutcomeFactLine` |
| **Unit Volume** | `seller-inbound` | The seller-declared volume of one each of a plan line, in cubic decimetres. Undeclared on any line makes the plan's volume unknown. | `inboundplan.Line.UnitVolumeDm3` |
| **Unsourceable** | `order-sourcing` | No node can still meet the promise; the group goes back to delivery-promise. | `assignment.StateUnsourceable` |
| **Vendor** | `vendor-connectivity` | An organisation operating fulfillment nodes for the network (the warehouse-systems fleet is vendor V-WS). | `vendor.VendorAccount` |
| **Vendor API** | `vendor-connectivity` | The Open Host Service of this context; its JSON schemas are the Published Language. | `apis/vendor-connectivity/openapi.yaml` |
| **Virtual Queue** | `order-sourcing` | Where assignments wait, re-optimisable, until their release point. | `assignment.VirtualQueue` |
| **Witness Path** | `delivery-promise` | The concrete node, pickup, departures and delivery wave that prove a promise is feasible; order-sourcing may choose a different path later. | `promise.WitnessPath` |

## Node types

| Node type | Operator | Capabilities | Meaning |
| --- | --- | --- | --- |
| `FULFILLMENT_CENTER` | VENDOR | OUTBOUND, INBOUND | Stores sellable inventory, receives inbound stock (including seller shipments), picks, packs and hands packages to the network at a pickup departure. |
| `INBOUND_CROSS_DOCK` | VENDOR | INBOUND | Receives bulk inbound and pushes it into fulfillment centres. Never a ship-from node for customer orders. |
| `RETURNS_CENTER` | VENDOR | RETURNS | The return location a customer return is routed to. |
| `SORTATION_CENTER` | NETWORK | SORT | Sorts packages by final destination and consolidates them onto outbound loads. |
| `DELIVERY_STATION` | NETWORK | LAST_MILE | Receives sorted packages and dispatches them on delivery routes inside its service area. |
| `AIR_HUB` | NETWORK | SORT, AIR | Gateway between the ground network and air lanes. |
| `PICKUP_POINT` | NETWORK, PARTNER | COLLECTION | A pickup point or locker the shopper collects a package from. One route stop of its serving delivery station, a checkout destination with no address, and never a lane endpoint. |

## Service tiers

| Tier | Max calendar days | May use nominal lane times |
| --- | --- | --- |
| `SAME_DAY` | 0 | no |
| `NEXT_DAY` | 1 | no |
| `TWO_DAY` | 2 | no |
| `STANDARD` | 7 | yes (basis NOMINAL) |
| `CONSOLIDATED` | 14 | yes (basis NOMINAL) |

## Translation to the warehouse-systems fleet

The two organizations deliberately use different words. The translation
happens in exactly one place: the fleet's `network-fulfillment`
Anti-Corruption Layer (its `internal/adapters/outbound/network/` package
today, renamed `outbound/retailnetwork/` by its ADR 0009). Fleet terms below
are read from `IQVO/network-fulfillment`, `IQVO/order-management` and
`IQVO/facility-layout` on `origin/develop`.

| retail-network term | warehouse-systems term | Note |
| --- | --- | --- |
| Vendor V-WS | the fleet | one vendor among many |
| Node (`nodeId`) | Site (`siteCode`) | mapping persisted in `network-fulfillment`, never a string convention |
| `vendorNodeCode` | `siteCode` | what the fleet sends when it registers a node |
| Node type `FULFILLMENT_CENTER` + subtype | `siteRole` (facility-layout ADR 0037) | see [Node model](/network/network-model/node-model) |
| Cutoff / pickup departure | CPT (`CPTSchedule`, process-path-management ADR 0010) | the fleet's CPT **is** the network's pickup cutoff at that node |
| Handling Time | `cycleTimeP95` of the eligible path | declared from the fleet's own number |
| Throughput Cap / cutoff `maxOrders` | remaining path capacity (`PathCapacityChanged`) | |
| Listing availability + basis | `CapabilityOffer{advertisedQuantity, basis}` | `PHYSICAL` / `THROUGHPUT_CONSTRAINED` exist on both sides |
| Purchase Order (`poNumber`) | `NetworkOrder` (`NetworkRef`) | |
| Required Ship-By | `requiredShipBy`, checked by OM `FeasibleBy` | |
| Acknowledgement accept / reject | `SubmitAcknowledgement(accepted)` | fill-or-kill on both sides |
| `CANNOT_MEET_SHIP_BY` | `INFEASIBLE_DEADLINE` | reject reason |
| `UNKNOWN_LISTING` | `UNTRANSLATABLE_SKU` | reject reason |
| Purchase order `EXPIRED` | `ACKNOWLEDGEMENT_DEADLINE_MISSED` | |
| Transaction (`transactionId`) | `SubmissionStatus` | pending until reconciled |
| Label (`labelRef`, `trackingNumber`) | `LabelResult` | no address on either side of the seam |
| Promise / deliver-by window | (none) | the fleet never sees the delivery promise; it sees only `requiredShipBy` |

