---
id: ubiquitous-language
title: Ubiquitous Language
sidebar_label: Ubiquitous Language
description: "The terms Partner Onboarding speaks, mapped to its code identifiers."
---

# Ubiquitous Language

:::info[As built]
Derived from [`network/model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/network/model/model.yaml). This context's service is built on `develop` ([`IQVO/partner-onboarding`](https://github.com/IQVO/partner-onboarding), read at `c0d35a0` on 2026-12-27, decided by [ADR 0013](/network/adr/0013-partner-onboarding-is-a-bounded-context)). It is in no release tag, has no warehouse-infra entry and is not deployed.
:::

| Term | Definition | Code identifier | Not to be confused with |
| --- | --- | --- | --- |
| **Partner Application** | One company's request to work with the network, with its review and decision. | `partnerapplication.Application` | A seller or vendor account, which is created by another context. |
| **Application ID** | The id the server issues for an application; subject and Kafka key of its events. | `partnerapplication.ID` | The partner ID. |
| **Partner ID** | The account id the applicant asks for; after approval it is the `sellerId` or `vendorId`. | `partnerapplication.PartnerID` | The application ID. |
| **Lane** | One way of working with the network: `SELLER` or `VENDOR`. | `partnerapplication.Lane` | A transportation lane of `node-topology`. |
| **Review** | The manager's examination; it starts the `UNDER_REVIEW` state. | `partnerapplication.StatusUnderReview` | A customer return review. |
| **Decision** | An approval or a rejection, with its time and, for a rejection, a reason. | `Approve`, `Reject` | A withdrawal, which is the applicant's act. |
| **Acknowledgement window** | The minutes a vendor gets to acknowledge a purchase order; asked for on a `VENDOR` application. | `AckWindowMinutes` | The window itself is applied by `vendor-connectivity`. |

## Neighbour terms

| Term | Definition (owner's) | Owner |
| --- | --- | --- |
| **Seller Account** | A seller organisation allowed to send stock to the network. | `seller-inbound` |
| **Vendor Account** | An organisation operating fulfillment nodes for the network. | `vendor-connectivity` |
