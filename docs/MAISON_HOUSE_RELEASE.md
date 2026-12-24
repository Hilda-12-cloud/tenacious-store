# Maison House and Passport — release notes

## House experience
- The new entry experience is `maison-house.html`.
- The house presents four rooms: Winter Silk (6 current products), Two-Moon Night (5), Orbit (6), and Phoenix Room (5).
- All 22 currently published products remain accessible through their existing product-detail pages.
- The current rooms are all open and accessible from the House entrance. Future products can extend a room or introduce a new door; existing products are not hidden behind future releases.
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

The view includes a private passport number, membership record, paid-purchase and gifting milestones, achievement gallery, Growth balance, Rising Spirit / Steadfast Spirit / Tenacious Spirit badges, and an optional Growth Leaderboard. Leaderboard participation is off by default and requires a customer-selected alias. The UI never submits a real name or email as the leaderboard identity.

The Passport also displays read-only discovery stamps from `GET /customer/discovery-passport`. Signed-in customers' explicit room selections are recorded through `POST /customer/discovery-passport/events`; anonymous browsing is not recorded. Discovery events award zero points and have no loyalty effect. Growth points and achievements do not issue discounts or reward codes. VIP and loyalty policy remain separate.

## Browser coverage
The Playwright House test verifies the four open rooms and all 22 existing product links, then simulates a signed-in customer entering Winter Silk and confirms the private discovery event is sent with zero growth points and no loyalty effect. The Passport test covers the passport number, achievement gallery, discovery stamps, all three Spirit badge states, alias privacy settings, and explicit leaderboard opt-in.

## Localization gate
House editorial copy is now present in all seven published locale catalogs (English, French, Spanish, German, Portuguese, Arabic, and Twi), with matching key structures and automated coverage. These translations are machine-drafted, not certified human translations. In particular, the Twi copy still requires review by a fluent Ghanaian Akan speaker before it is represented as fully reviewed or final. The Maison Passport label is treated as a brand feature name.

## Release safety
This branch is a draft preview. It requires the coordinated backend/storefront release: the Passport UI depends on PR #5's API routes and additive schema. No production Worker, D1 migration, DNS route, or live storefront deployment is performed by this branch.
