# Maison House and Passport — release notes

## House experience
- The new entry experience is `maison-house.html`.
- The House is a single elegant architectural doorway with the welcome line “No address. It finds you.”
- Opening the doorway leads directly to the existing Maison Tenacious storefront; it does not introduce themed rooms, fictional room names, or a second product catalogue.
- All 22 currently published products remain accessible through their existing product-detail pages.
- The primary house identity is MAISON TENACIOUS. The public-facing @TENACIOUS identity remains part of the brand system.
- No product IDs, variant IDs, Printful mappings, prices, cart behavior, checkout, payment, or fulfilment logic are changed by this work.

## Maison Passport
The authenticated My Account Passport view consumes the staged backend routes from PR #5:
- `GET /customer/passport`
- `GET /customer/achievements`
- `GET /customer/growth`
- `GET /customer/growth-profile`
- `PATCH /customer/growth-profile`
- `GET /customer/leaderboard`
- `GET /customer/discovery-passport`

The view includes a private passport number, membership record, paid-purchase and gifting milestones, achievement gallery, Growth balance, Rising Spirit / Steadfast Spirit / Tenacious Spirit badges, and an optional Growth Leaderboard. Leaderboard participation is off by default and requires a customer-selected alias. The UI never submits a real name or email as the leaderboard identity. The House entrance itself remains a single doorway; Passport features live in the authenticated account experience.

The Passport also displays read-only discovery stamps from `GET /customer/discovery-passport`. Signed-in customers' explicit discovery actions (such as reading a Journal story or exploring a collection/category) may be recorded through `POST /customer/discovery-passport/events`; anonymous browsing is not recorded. The event model contains no room-selection events. Discovery events award zero points and have no loyalty effect. Growth points and achievements do not issue discounts or reward codes. VIP and loyalty policy remain separate.

## Browser coverage
The House test verifies the single doorway and its direct route into the existing storefront. The Passport test covers the passport number, achievement gallery, discovery stamps, all three Spirit badge states, alias privacy settings, and explicit leaderboard opt-in. No room-selection events are used or implied.

## Localization gate
The seven locale catalogs (English, French, Spanish, German, Portuguese, Arabic, and Twi) currently share matching key structures. The Twi customer-facing copy coverage workflow has not yet passed, and no language is represented as fully human-reviewed. Twi still requires review by a fluent Ghanaian Akan speaker before it is represented as final. The Maison Passport label is treated as a brand feature name.

## Release safety
This branch is a draft preview. It requires the coordinated backend/storefront release: the Passport UI depends on PR #5's API routes and additive schema. No production Worker, D1 migration, DNS route, or live storefront deployment is performed by this branch.

## Coordinated checkout shipping candidate
- Checkout now supports a Standard default and an optional Express method only when Printful returns a valid live USD rate for the exact cart and delivery address.
- Changing the delivery method requests a fresh server quote. The selected method is included in the saved quote integrity payload, persisted on the order, and passed to Printful during fulfilment.
- Migration `0005_orders_shipping_method.sql` adds `orders.shipping_method` with a Standard default so existing orders retain their current meaning and totals.
- Unit tests cover malformed, duplicate, unsupported, missing-Standard, and unavailable-Express rate responses. Browser tests exercise the selection UI with mocked rates; they do not prove a live Printful API response.
- Real Printful live-rate verification still requires an isolated preview Worker with a separately configured `PRINTFUL_API_TOKEN` and isolated D1. Production credentials and the live order database are not used for preview testing.
