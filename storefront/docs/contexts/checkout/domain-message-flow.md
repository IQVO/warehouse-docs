---
id: domain-message-flow
title: Domain Message Flow
sidebar_label: Domain Message Flow
description: Six Checkout scenarios as ddd-crew domain message flows, covering opening a session, confirming through authorize and place to completion, a decline and another token, a late requote or contract failure, an in-doubt placement, and an agent reading a session over MCP or A2A.
---

# Domain Message Flow

:::info[Released at v0.1.4, applied to the k3s cluster]
Derived from [`model/model.yaml`](https://github.com/IQVO/warehouse-docs/blob/main/storefront/model/model.yaml). The `checkout` service is built on develop ([`IQVO/checkout`](https://github.com/IQVO/checkout) at `51e0379`, checked 2026-12-02), released at v0.1.4 and applied to the k3s cluster: the api and the A2A agent are deployed, the MCP server is registered in warehouse-infra and switched off. Every `Err...` name, REST route and CloudEvents type of this context named on this page exists in the service; where the built service differs from the model's design, the page says so (**As built**) or the context's [Service and operations](/storefront/contexts/checkout#service-and-operations) section lists it.
:::

Following ddd-crew [Domain Message Flow Modelling](https://github.com/ddd-crew/domain-message-flow-modelling).
Six scenarios. Participants are contexts and actors. Every arrow is a
message from the model, prefixed `cmd:` (command), `qry:` (query) or `evt:`
(event). A `Note` names a command the session runs on itself. Kafka is drawn
as one participant. Event names are written `entity.EventName`; the full
type is `com.retailnetwork.<tier>.<producer>.<entity>.<EventName>` (see
[Domain Events](/storefront/contexts/checkout/domain-events)). REST path
parameters are written without braces. The storefront-wide flows follow from
the [Context Map](/storefront/strategic-design/context-map).

## 1. A shopper opens a session from a ready cart

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 110, "actorMargin": 12, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant BFF as storefront-bff
    participant CK as checkout
    participant SC as shopping-cart
    participant DP as delivery-promise
    participant PR as pricing
    participant K as Kafka analytics
    BFF->>CK: cmd: OpenSession<br/>POST /checkout-sessions
    CK->>SC: qry: GetCart<br/>GET /carts/cartId
    SC-->>CK: qry: reply cart, version,<br/>groups, selections, readiness
    Note over CK: ErrCartNotCheckoutReady<br/>when readiness does not hold
    CK->>DP: qry: GetDeliveryOffer<br/>per selected offer
    DP-->>CK: qry: reply offer still QUOTED<br/>(or ErrOfferNotQuotable, 422)
    CK->>PR: cmd: IssuePriceQuote<br/>POST /price-quotes
    PR-->>CK: cmd: reply binding quote,<br/>total, expiresAt
    Note over CK: lines numbered 1..n,<br/>groups by the quote groupNo,<br/>session OPEN
    CK->>K: evt: checkoutsession.CheckoutOpened
    CK-->>BFF: cmd: reply 201 OPEN<br/>with the binding total
```

Derived from: `model.yaml → contexts[checkout].inbound` (BFF rows),
`.aggregates[CheckoutSession].commands` + `.invariants`, `.sync_calls`
(`GetCart`, `GetDeliveryOffer`, `IssuePriceQuote`),
`.publishes[CheckoutOpened]`; `contexts[pricing].inbound`;
`network/model/model.yaml → contexts[delivery-promise].inbound` (caller
`shopper / storefront`, `GetDeliveryOffer`).

Omitted: the outbox write and relay (see
[Sequence Diagrams](/storefront/contexts/checkout/sequence-diagrams)); the
`503` the REST contract names when one of the three dependencies is
unreachable (the shopper retries with the same `Idempotency-Key`); and the
case where an offer is not `QUOTED`, or expires within 2 minutes, at this
pre-check: `ErrOfferNotQuotable`, `422 offer-not-quotable`, no session and no
state change (hotspot H3, resolved, on
[EventStorming](/storefront/contexts/checkout/eventstorming)). The check runs
at open only; confirm does not repeat it.

## 2. Confirm: authorize, place the order, complete

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 96, "actorMargin": 8, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant BFF as storefront-bff
    participant CK as checkout
    participant CP as customer-payments
    participant CO as customer-ordering
    participant K as Kafka
    participant SC as shopping-cart
    BFF->>CK: cmd: ConfirmSession<br/>POST /checkout-sessions/sessionId/confirmations, token
    Note over CK: ErrPriceQuoteExpired<br/>OPEN to AUTHORIZING
    CK->>CP: cmd: AuthorizePayment<br/>key sessionId:auth:authAttempt,<br/>allocations per group
    CP-->>CK: cmd: reply authorizationId, total
    Note over CK: RecordAuthorization<br/>AUTHORIZING to PLACING,<br/>placement request stored<br/>(a mismatch is DECLINED, void owed,<br/>409 authorization-mismatch)
    CK->>CO: cmd: PlaceOrder via ACL<br/>POST /checkout<br/>key sessionId
    CO-->>CK: cmd: reply orderId
    Note over CK: RecordPlaced<br/>PLACING to COMPLETED
    CK->>K: evt: checkoutsession.CheckoutCompleted
    CK-->>BFF: cmd: reply 200 COMPLETED<br/>with orderId
    K->>SC: evt: CheckoutCompleted<br/>cart closes
    K->>CP: evt: CheckoutCompleted<br/>order bound
```

Derived from: `model.yaml → contexts[checkout].aggregates[CheckoutSession]`
(`transitions`, `invariants`, `commands`), `.sync_calls` (`AuthorizePayment`,
`PlaceOrder`), `.publishes[CheckoutCompleted]`;
`contexts[customer-payments].policies[BindOrderOnCheckoutCompleted]` and
`contexts[shopping-cart].policies[CloseOnCheckoutCompleted]`;
`network/model/model.yaml → contexts[customer-ordering].inbound`
(`PlaceOrder`).

The two consumers react independently; neither blocks the answer to the
shopper. Omitted: the transactional outbox, the replies' status codes on the
two network and payment calls beyond the success path, and the parked
fulfilment facts `customer-payments` applies after the bind (gap S4).

## 3. A decline, then another token

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 110, "actorMargin": 12, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant BFF as storefront-bff
    participant CK as checkout
    participant CP as customer-payments
    participant K as Kafka analytics
    BFF->>CK: cmd: ConfirmSession<br/>first payment method token
    CK->>CP: cmd: AuthorizePayment<br/>POST /payment-authorizations
    CP-->>CK: cmd: reply declined
    CP->>K: evt: paymentauthorization.PaymentDeclined
    Note over CK: RecordDecline<br/>AUTHORIZING to DECLINED
    CK->>K: evt: checkoutsession.CheckoutDeclined
    CK-->>BFF: cmd: reply 200 DECLINED
    Note over BFF: the shopper picks another<br/>payment method while the<br/>price quote is valid
    BFF->>CK: cmd: ConfirmSession<br/>second payment method token
    Note over CK: ErrPriceQuoteExpired<br/>if the quote has lapsed<br/>DECLINED to AUTHORIZING
    CK->>CP: cmd: AuthorizePayment<br/>POST /payment-authorizations<br/>new key (authAttempt + 1)
    CP-->>CK: cmd: reply authorizationId
    Note over CK: RecordAuthorization<br/>AUTHORIZING to PLACING,<br/>then scenario 2 from the place-order step
```

Derived from: `model.yaml → contexts[checkout].business_decisions` (a
decline keeps the session open), `.aggregates[CheckoutSession].transitions`
(`RecordDecline`, `DECLINED → AUTHORIZING`), `.publishes[CheckoutDeclined]`;
`contexts[customer-payments].publishes[PaymentDeclined]`.

A decline voids nothing, because no authorization exists. The quote is the
clock: the session stays open for as long as the binding price quote is valid,
and `ExpireOnQuoteExpiry` ends it afterwards (`DECLINED → EXPIRED`, hotspot
H1, resolved). The second `AuthorizePayment` is a new attempt: `authAttempt`
(which starts at 0) is incremented on `DECLINED → AUTHORIZING`, so the key
`<sessionId>:auth:<authAttempt>` differs and the first, declined answer is not
replayed (hotspot H2, resolved).

## 4. A late requote, or a contract failure

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 110, "actorMargin": 12, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant BFF as storefront-bff
    participant CK as checkout
    participant CO as customer-ordering
    participant CP as customer-payments
    participant K as Kafka analytics
    Note over CK: session PLACING,<br/>authorization held,<br/>PlaceOrder just sent
    CK->>CO: cmd: PlaceOrder via ACL<br/>POST /checkout
    alt definitive 409, offer no longer quotable
        CO-->>CK: cmd: reply 409 with requoted offers
        Note over CK: the ACL maps it to a requote<br/>a definitive rejection allows a void
        CK->>CP: cmd: VoidAuthorization<br/>POST .../voids<br/>key sessionId:void
        CP-->>CK: cmd: reply voided
        Note over CK: RecordRequoteRequired<br/>PLACING to REQUOTE_REQUIRED
        CK->>K: evt: checkoutsession.CheckoutRequoteRequired
        CK-->>BFF: cmd: reply 200 REQUOTE_REQUIRED<br/>with requotedOffers
    else definitive 422, a contract bug
        CO-->>CK: cmd: reply 422
        CK->>CP: cmd: VoidAuthorization<br/>key sessionId:void
        CP-->>CK: cmd: reply voided
        Note over CK: RecordFailure and an alert<br/>PLACING to FAILED
        CK->>K: evt: checkoutsession.CheckoutFailed
        CK-->>BFF: cmd: reply 200 FAILED
    end
```

Derived from: `model.yaml → contexts[checkout].business_decisions` (a
definitive 409 voids and asks for a requote, a 422 is a contract bug),
`.aggregates[CheckoutSession].transitions` (`RecordRequoteRequired`,
`RecordFailure`), `.sync_calls` (`VoidAuthorization`: "only after a definitive
rejection"), `.publishes[CheckoutRequoteRequired, CheckoutFailed]`, and the
`Requote` term; `contexts[customer-payments].inbound` (`VoidAuthorization`).

The void is why `REQUOTE_REQUIRED` and `FAILED` can be recorded: both follow a
successful void (REST contract description). What the session does when the
void itself fails is not in the model (hotspot H5). The shopper starts the
next attempt from the cart, with a new session. The REST contract says the BFF
writes the requoted offers into the cart as a new quote; the cart's
`AcceptRequotedOffers` (`POST /carts/{cartId}/delivery-requote-acceptances`, hotspot H10)
takes them, though `storefront-bff` has no route for it yet. Omitted:
the network's wire shapes (`offer-not-quotable`, `requotedOffers`), which are
the ACL's concern; they are in the network model and customer-ordering's
contract on develop (hotspot H8, resolved).

## 5. An in-doubt placement, resolved by replay

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 110, "actorMargin": 12, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant BFF as storefront-bff
    participant CK as checkout
    participant CO as customer-ordering
    participant K as Kafka
    Note over CK: session PLACING,<br/>authorization held
    CK->>CO: cmd: PlaceOrder via ACL<br/>key sessionId
    CO--xCK: timeout or 503
    Note over CK: RecordPlacementInDoubt<br/>PLACING stays PLACING,<br/>no void, no new attempt
    CK-->>BFF: cmd: reply 202 PLACING
    BFF->>CK: qry: GetSession<br/>GET /checkout-sessions/sessionId
    CK-->>BFF: qry: reply 200 PLACING
    Note over CK: ResolveInDoubtPlacements<br/>backoff, alert at 20 h
    CK->>CO: cmd: PlaceOrder replay<br/>stored body, same key sessionId
    CO-->>CK: cmd: reply the first response, orderId
    Note over CK: RecordPlaced<br/>PLACING to COMPLETED
    CK->>K: evt: checkoutsession.CheckoutCompleted
    BFF->>CK: qry: GetSession
    CK-->>BFF: qry: reply 200 COMPLETED
```

Derived from: `model.yaml → contexts[checkout].business_decisions` (a 503 or
timeout leaves the session `PLACING`, answers 202, and the resolver replays),
`.policies[ResolveInDoubtPlacements]`,
`.aggregates[CheckoutSession].invariants` (`ErrPlacementInDoubt`),
`.inbound` (`GetSession`), `.rest`.

The replay is safe because the stored request is PII-free and byte for byte
the same, and `customer-ordering` replays its first response to a repeated
`Idempotency-Key`. A replay can end any of the three definitive ways: the
diagram shows the success; a `409` or `422` on the replay takes scenario 4
from the void on. If the network is still unreachable the session stays
`PLACING`, and the alert at 20 h comes before the network's 24 h window.
Omitted: the BFF's polling cadence, which the model does not define; and the
interplay with `customer-payments`' `VoidUnboundAuthorizations`, which voids an
authorization with no `CheckoutCompleted` after 24 h (hotspot H6).

## 6. An agent asks where a checkout session stands (MCP / A2A)

```mermaid
%%{init: {"sequence": {"wrap": true, "width": 110, "actorMargin": 12, "messageMargin": 28, "boxMargin": 6, "noteMargin": 6, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    participant AG as AI client
    participant CK as checkout
    AG->>CK: qry: get_checkout_session (MCP)<br/>or checkout_session_status (A2A)<br/>sessionId
    Note over CK: GetSession, the read behind<br/>GET /checkout-sessions/sessionId<br/>no state change, no event
    CK-->>AG: qry: reply state, lines, groups,<br/>binding total, authorizationId, orderId
```

Derived from: **as built** (`51e0379`), not from the model:
`internal/adapters/inbound/mcp/tools.go` (`get_checkout_session`, L1 inform),
`internal/adapters/inbound/a2a/skills.go` (`checkout_session_status`, L1
inform), `internal/application/usecases/queries.go` (`GetSession`), service
[ADR 0005](https://github.com/IQVO/checkout/blob/develop/docs/adr/0005-mcp-server.md)
and [ADR 0007](https://github.com/IQVO/checkout/blob/develop/docs/adr/0007-a2a-inbound-adapter.md).

The agent surface is this one read: an agent asks where a session stands and
gets the same session the BFF polls, through the Agent Router
(`/api/mcp/checkout`, switched off in warehouse-infra; `/api/a2a/checkout`,
deployed). A2A is delegation only: no fact travels over it, and the agent never
opens or confirms a session. Omitted: the REST route, which the BFF uses in
scenarios 2 and 5, and the transports' own handshakes.
