# Maintained production commerce Worker

This directory is the maintained source for the existing `tenacious-payments` Worker. The frozen `workers/production-snapshot/` copy remains a reference snapshot of the deployed code captured for review.

## Production resources preserved

- D1: `tenacious-commerce-db` (`be1d9fea-8ecc-48dc-9e00-f7900efbacff`), binding `DB`.
- Workers AI binding: `AI`.
- Email Sending binding: `EMAIL`, sender restricted to `support@maisontenacious.com`.
- Cron triggers: hourly maintenance and the daily 04:00 UTC catalogue sync.
- Existing Cloudflare secrets remain configured in the account and are intentionally not copied into this repository: `ADMIN_API_TOKEN`, `Paystack_secret_key`, `POSTMARK_SERVER_TOKEN`, `PRINTFUL_API_TOKEN`, and `ZOHO_CPAAS_API_KEY`.

The Wrangler configuration is a source-of-truth declaration of the existing resource bindings and observability settings. Do not add secret values to source control.

## Email verification boundary

Customer sign-in uses Postmark verification links through `/customer/auth/request-link` and `/customer/auth/confirm-link`. In this maintained source, the legacy six-digit routes return HTTP 410 and cannot invoke Zoho CPaaS. The currently deployed Worker remains unchanged until a separately approved production release. The maintained Hilda source is aligned to the six currently supported live storefront languages: English, French, Spanish, Portuguese, Arabic, and German. Twi/Akan remains in the preserved locale catalogue for later review and is not offered to customers; Dutch remains omitted until its complete locale is reviewed. Zoho CPaaS remains configured for the existing non-verification transactional mail flow; its credentials and invoice/receipt delivery configuration are not removed or rotated by this change.

## Verified-purchase reviews and order tracking

- In this maintained source, paid order items retain the verified catalogue `product_key` from the server-side catalogue lookup; the checkout client cannot choose or forge the product key.
- The staged additive migration adds `order_items.product_key` and a `product_reviews` table linked to the owning customer, order, and order item. Exact product-name matches are backfilled for historical items; unmatched historical items remain ineligible.
- Customer review submission requires an authenticated session and a paid/fulfilling/fulfilled order item belonging to that customer. One review is allowed per order item; new reviews enter moderation as pending and are not public until approved.
- The staged public product-review API exposes only approved verified-purchase reviews and never exposes customer email or ID. Admin review listing and approval/rejection are protected by the existing admin token. These review routes become available only after the production D1 migration and Worker release are separately approved.
- Existing Printful tracking sync and customer order-history/tracking APIs remain in place. The scheduled birthday-email job targets opted-in customers with a saved birthday and uses idempotent `email_outbox` records/retries.
- Concierge AI recommendations are recorded in `customer_recommendations` with customer, product key, source, request type, conversation context, and rationale. The admin customer detail and dedicated recommendation endpoints are protected by the existing admin token; customers cannot read these internal records. Manual admin recommendations are supported.
- No frontend review UI or customer-facing recommendation-history UI has been added in this backend-only change.

## Maison collections and Pairing Atelier API

- The staged Maison taxonomy migration seeds all 22 active storefront product keys into Maison Apparel (12), Maison Accessories (6), and Maison Living (4), preserving the existing Printful product/variant mapping.
- The three curated Pairing Atelier combinations are stored as data: The Living Ritual, The Daily Carry, and The Table Ritual. Their default options and product references are stored separately from presentation.
- Read-only public endpoints are prepared: `GET /maison/collections`, `GET /maison/catalogue`, and `GET /maison/pairings`. They return product names, collection/edit metadata, price and available size/colour options, but do not expose Printful variant IDs or SKUs.
- The current Pairing Atelier page remains static until the frontend is connected to these endpoints. The staged migration and API are not live until the production D1 migration and Worker release are separately approved.

## Release safety

- Pull requests and feature-branch pushes run syntax checks, route tests, and a Wrangler dry-run build.
- Production migration/deployment is available only through a manual workflow dispatch from `main`. It requires all three explicit approvals: `backup_restore_approved=true`, `apply_migrations=true`, and `deploy=true`, plus the existing Cloudflare API token.
- This PR does not deploy or change the live Worker, D1 schema, Paystack, Printful, customer records, or secrets.
- Completed on 2026-12-29: the latest available production D1 backup was restored into an isolated EU database, all five candidate migrations were applied successfully to that restored schema, all 54 table row counts and 105 schema objects matched production before migration, and the foreign-key check returned no violations. The only pre-migration row-value difference was refreshed `last_seen_at` metadata in 22 Printful catalogue snapshot records; product IDs, names, and snapshot hashes matched. The deployed commerce/Hilda bindings, compatibility dates, and cron schedules were compared with this configuration. Temporary restore databases were deleted after verification. The manual production migration/deployment gate remains disabled pending explicit approval and the final release review.
