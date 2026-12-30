# Maison Tenacious coordinated production release

## Current release posture

- The production Pages project is connected to GitHub and currently identifies `main` as its production branch.
- Automatic production Pages deployments are enabled. A merge to `main` would therefore publish the storefront unless this setting is temporarily paused.
- The production commerce Worker and production Hilda Worker have separate staged sources.
- Production D1 is unchanged by the candidate migrations. The shipping-method migration has been rehearsed on the isolated restore database.
- The current production D1 backup bucket must contain a fresh, verified export before any production migration or deployment.
- The latest stored snapshot (2026-12-28) has the same production table set and matching live counts for customers, orders, order items, payments, fulfilment, tracking, sessions, and email outbox. A same-day D1 export was generated during this review but is not yet archived in the R2 backup bucket.
- The existing `tenacious-commerce-restore-test` database already contains customer/order data and a later `2026-12-27-001` migration. Do not overwrite it or treat it as a clean restore target; a fresh restore of the latest snapshot into a new isolated database and integrity/foreign-key verification remain outstanding.
- Passkeys preproduction is deployed on `passkeys-preview.maisontenacious.com` with all three preproduction D1 migrations present. The production passkeys Worker is not deployed, and `api.maisontenacious.com` currently has no DNS record; the candidate Worker expects that hostname. Do not expose production passkey controls until the hostname/route is deliberately provisioned, the production D1 migration is rehearsed and applied under the release gate, and an end-to-end test passes.
- Paystack remains GHS-only. Do not change Paystack currency settings or introduce Flutterwave as part of this release.
- Printful product IDs, variant IDs, SKU values, sync mappings, and fulfilment identifiers must remain unchanged.

## Required release sequence

1. **Freeze and verify the candidate**
   - Confirm the release PR head SHA and all required checks.
   - Verify the six currently supported locale catalogs and confirm Twi is absent from the customer-facing selector and Hilda allowlist. Preserve `locales/tw.json` and its audit history for a later reviewed release.
   - Verify desktop/mobile browser journeys, checkout quote integrity, Maison product-name display, Hilda release tests, and customer/admin separation.
   - Confirm the private preview uses only sample data and cannot reach live customer, order, payment, or checkout endpoints.
   - Confirm both the named release-preview alias and generated hashed `*.tenacious-store.pages.dev` previews are protected by the owner-only Cloudflare Access policy.

2. **Secure the production backup**
   - Run a fresh production D1 export to the `tenacious-d1-backups` R2 bucket.
   - Verify the object exists, has non-zero size, and can be downloaded.
   - Restore it into an isolated D1 database and compare schema, row counts, and foreign-key integrity.
   - Do not set `backup_restore_approved=true` until these checks pass.

3. **Prevent an early Pages deployment**
   - Read the Pages project configuration and confirm the production branch and deployment settings.
   - Temporarily set `source.config.production_deployments_enabled=false` while leaving preview deployments enabled.
   - Verify the setting before merging. This prevents the merge itself from publishing the new storefront before the backend is ready.

4. **Merge the reviewed candidate**
   - Merge the approved release candidate into `main` only after the backup and test gates pass.
   - Keep the production Pages deployment paused during the backend release.

5. **Apply additive D1 migrations and deploy backend**
   - Run the `Production commerce Worker checks` workflow from `main`.
   - Set `backup_restore_approved=true`, `apply_migrations=true`, and `deploy=true`.
   - This applies the reviewed additive migrations and deploys the commerce Worker. Existing order/customer records and Printful identifiers must remain intact.

6. **Deploy Hilda**
   - In the same workflow, set `deploy_hilda=true`.
   - The staged Hilda Worker keeps the AI binding, preserves disabled trace collection, uses the 22 Maison customer-facing product names, the single-door House, six currently supported languages, and live-rate-only Express guidance. Twi remains preserved but unavailable until its copy review is complete.
   - Verify `/health` and a harmless public knowledge question before publishing the storefront.

7. **Publish the Pages storefront**
   - Create a Cloudflare Pages deployment from the verified `main` commit only after the commerce Worker and Hilda are healthy.
   - Verify the deployment is marked production and that `maisontenacious.com` and `www.maisontenacious.com` serve the expected commit.
   - Re-enable automatic production deployments after the successful deployment is confirmed.

8. **Live verification**
   - Test product detail, Maison display names, cart identity preservation, shipping quote refresh, Standard default, and Express only when a valid Printful rate exists.
   - Verify email-link sign-in and passkey API routing without disabling the email fallback.
   - Verify order creation, customer account isolation, admin-only order search, Printful fulfilment payload integrity, and customer email delivery.
   - Do not create a real charge or fulfilment order as a test unless separately authorised.

## Hard stop conditions

- No fresh, restorable production D1 backup.
- Any failed required CI or browser test.
- Any missing keys/placeholders in a currently supported locale, or Twi accidentally exposed before its review is complete.
- No isolated Printful live-rate verification, or invalid/unsupported live rate handling.
- Production passkey hostname/routing not verified.
- Hilda source/config not validated.
- Any mismatch in Printful product/variant/SKU identifiers.
- Any preview path that can read or mutate live customer/order/payment data.

If a hard stop remains, leave production Pages, commerce Worker, Hilda, DNS and D1 unchanged. Do not bypass the gate to meet a date.
