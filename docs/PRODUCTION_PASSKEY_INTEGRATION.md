# Maison Tenacious — production passkey integration plan

Status: production integration source and a gated deployment workflow are prepared. The production passkey Worker is not deployed, `api.maisontenacious.com` has no DNS record, and the passkey migration has not been applied to production. The existing storefront passkey controls therefore remain hidden. No production customer, payment, or email settings have been changed.

## Verified production constraints
- The live account page is `account.html` + `customer-account.js`.
- The page currently stores the customer session in `sessionStorage` under `tenaciousCustomerSession` and sends it as a Bearer token to the production Worker.
- The live Worker confirms email-link requests at `/customer/auth/request-link` and `/customer/auth/confirm-link`; confirmation currently returns a bearer token and inserts a 30-day row into `customer_sessions`.
- The production `customerSession` helper currently accepts only an Authorization Bearer token and checks `revoked_at IS NULL` plus `expires_at > now`. The current `/customer/logout` handler revokes the Bearer token hash.
- The live Worker CORS allowlist currently includes the apex domain, `www`, and the GitHub Pages origin, but it does not currently implement credentialed cookie CORS.
- Existing email-link authentication must remain available.
- Staging passkeys are scoped to `tenacious-passkeys-staging.hildaocran3.workers.dev` and its isolated D1. Staging credentials cannot be reused on the live domain.
- Production passkeys must use RP ID `maisontenacious.com` and allowed origin `https://maisontenacious.com` (and explicitly decide whether `www.maisontenacious.com` is also an allowed origin; RP ID remains the registrable domain).
- Existing customer IDs must be the association key. Never create duplicate customer records during passkey registration.

## Required implementation design
1. Preserve the verified production bearer-session model. The account page stores the 30-day session token in `sessionStorage` under `tenaciousCustomerSession` and sends it as an Authorization Bearer token. The passkey service must issue the same hashed-token row in the existing `customer_sessions` table; it must not introduce a parallel cookie/session system or invalidate existing sessions.
2. The selected first-party API hostname is `api.maisontenacious.com`. The production Wrangler configuration now declares the staged Worker route `api.maisontenacious.com/*`; this is a repository-only change and does not create DNS, deploy a Worker, or change live routing. Keep exact-origin CORS for `https://maisontenacious.com` and `https://www.maisontenacious.com`, `Vary: Origin`, and allow only the required Authorization and Content-Type headers. No wildcard CORS and no credentialed cookie CORS are needed for this bearer-token design. Keep the existing production API base unchanged until the first-party hostname is verified.
3. Reuse the existing production customer identity and session schema. Do not fork customer identity logic, weaken email-link token verification, or change the format of existing customer session records.
4. Add discoverable WebAuthn authentication with user verification required, challenge expiry and atomic one-time consumption, strict origin/RP checks, credential ownership binding, rate limits, audit events, and counter handling compatible with synced passkeys (including zero counters).
5. Registration must require a currently authenticated customer session and explicit user action. Store public keys only; never store authenticator private keys. Before enabling registration in the storefront, require the existing bearer session to have been created within the previous 10 minutes. The current email-link sign-in flow creates that fresh session; both registration-options and registration-verification endpoints enforce the window.
6. Keep passkey removal disabled until one-time server-verified email-link reauthentication, customer notification, audit logging, and recovery behavior are implemented.
7. Logout must revoke the server-side bearer-session hash. The passkey API exposes the same bearer revocation behavior for its isolated test environment, and automated replay checks must prove the old token receives 401; clearing `sessionStorage` alone is not sufficient.
8. Preserve email-link recovery as the fallback. Passkey failure must not block email sign-in. In the maintained commerce Worker source, disable only the legacy six-digit verification routes (HTTP 410); preserve Zoho CPaaS for non-verification transactional mail and leave its credentials unchanged. Keep Postmark email-link delivery unchanged.

## Verified live D1 schema
The production D1 binding is `DB` and the database is `tenacious-commerce-db` (ID `be1d9fea-8ecc-48dc-9e00-f7900efbacff`). Read-only schema inspection confirmed:
- `customers.id` is `TEXT PRIMARY KEY`.
- `customer_sessions` has `id`, `customer_id` (FK to `customers(id)` with `ON DELETE CASCADE`), `token_hash` (unique), `expires_at`, `revoked_at`, and `created_at`.
- `customer_auth_codes` has the existing one-time email-link fields, including `consumed_at`, `failed_attempts`, and `expires_at`.

## Additive D1 migrations
`migrations/production-passkeys/0001_passkeys.sql` creates only passkey-specific tables and indexes. It is deliberately not applied. Align the passkey credential `customer_id` with the verified `TEXT` customer ID and add an FK to `customers(id)` with `ON DELETE CASCADE`. Before applying to production, take and verify a D1 backup/restore. The migration has now also been rehearsed against the restored production snapshot in `tenacious-commerce-restore-test`: it added exactly five passkey tables and their indexes, preserved all 54 existing table row counts and existing schema objects, left all five passkey tables empty, and produced zero foreign-key violations. Do not modify or backfill existing customer/session rows.

`workers/production/migrations/0004_maison_discovery_passport.sql` adds the private `maison_discovery_events` table and customer-scoped indexes used by the Maison Passport Discovery Record. It constrains event types and reference length, cascades deletion with the customer record, and does not award growth points or affect VIP/loyalty status. It is staged only; it has not been applied to production. Its SQLite migration smoke coverage is included in `workers/production/test/migration_smoke.py`.

## Mandatory acceptance tests before production deployment
- Existing email-link request, confirmation, session creation, account dashboard, orders and logout still pass.
- Existing bearer sessions remain valid during any transition window; no forced logout or session invalidation.
- Passkey registration only for the authenticated customer; duplicate registration and cross-customer binding rejected.
- Valid discoverable passkey authentication returns the correct existing customer.
- Wrong origin, wrong RP ID, expired/replayed challenge, unknown/revoked credential, invalid signature and rate limit all rejected.
- Passkey sign-in returns the existing bearer-session token in JSON, matching the current account API contract; the storefront may store it only in its existing `sessionStorage` key. Never place tokens in URLs or logs, and do not introduce a cookie session.
- Session expiry and server-side logout replay return 401.
- Exact-origin CORS, bearer authorization, and cookie-only rejection tests pass; no credentialed cookie CORS is introduced.
- Synced passkeys with zero signature counter work without weakening signature verification.
- Recovery through verified email link works on another device.
- Paystack checkout, webhook processing, Printful fulfilment and public storefront smoke tests remain unaffected.

## Isolated first-party preproduction environment
- Created separate D1 database `tenacious-passkeys-preproduction` (`066252d3-a79e-4215-b0d8-5bcf21affd94`) in WEUR. It contains only isolated test records; no production customer data was copied.
- The preproduction Worker at `https://passkeys-preview.maisontenacious.com` is deployed and its health endpoint passes. Its RP ID is `maisontenacious.com`; its exact allowed origin is `https://passkeys-preview.maisontenacious.com`.
- The preproduction wrapper serves the test page but delegates passkey API requests to the same `passkeys-production/src/index.ts` source used by the planned production Worker. It therefore tests the actual production passkey service code, not a parallel implementation.
- Applied preproduction migration `0003_align_production_passkey_schema.sql`. The isolated D1 customer/session, user-handle, credential, and challenge rows were preserved; customer columns, passkey foreign keys, and rate-limit schema now match the production service contract.
- Preproduction CI passed typecheck, all 14 security tests, Wrangler build/deploy, health verification, and live API smoke checks. The live smoke verified bearer session acceptance, registration-options issuance for a fresh session, server-side logout, replay rejection with HTTP 401, and stale-session rejection with HTTP 403. Test-created customers/sessions/challenges were cleaned up.
- Physical-device WebAuthn registration and authentication have already been exercised by the founder across Android devices, including a family member's phone, in the prior passkey testing sessions. The founder has explicitly confirmed these tests were completed; do not ask for repeated device ceremonies. The automated smoke test remains supplementary evidence. If the relying-party hostname or origin is changed after those tests, verify the final hostname configuration without repeating the full test suite.

## Deployment and rollback gates
- Preserve the verified production D1 backup object and current Worker version/configuration. The isolated restore rehearsal has passed; production remains unchanged.
- Deploy to a separate production-like environment first, using a test customer and separate D1.
- Run all automated and manual acceptance tests.
- Apply the already rehearsed additive migration only after final production schema/backup review and explicit release approval.
- Deploy Worker and storefront as a coordinated, reversible release; verify health and existing email-link login immediately.
- Keep passkey UI feature-flagged until live smoke tests pass. Rollback must disable passkey routes/UI without deleting passkey rows or touching customer sessions/orders.

## Remaining release gates
- A maintained commerce Worker source exists at `workers/production/worker.js`, with syntax/route tests, a dry-run build, and a manual-only production deploy workflow. The coordinated commerce Worker and Hilda release is now deployed.
- The passkey Worker has a separate manual-only deployment workflow at `.github/workflows/passkey-production-deploy.yml`. Its D1 binding explicitly points to `../migrations/production-passkeys`; it requires all four inputs (`backup_restore_approved`, `api_dns_ready`, `apply_migration`, `deploy_worker`) to be true and runs only from `main`.
- A read-only check on 2026-12-30 confirmed that none of the five passkey tables or indexes exist in production D1 and that the current `d1_migrations` history contains only the five coordinated commerce migrations. The passkey migration remains unapplied.
- Cloudflare DNS currently has no record for `api.maisontenacious.com`. A proxied DNS record must be created and verified before running the passkey deployment workflow. The workflow checks that the hostname resolves before applying the additive migration.
- Production D1 backup and isolated restore rehearsal completed on 2026-12-24. The SQL backup was stored in the dedicated R2 backup bucket and restored into `tenacious-commerce-restore-test`, never into production. The restored database matched production schema objects exactly (105 objects), all 54 user-table row counts matched (626 total rows), and both databases reported zero foreign-key violations. The additive passkey migration was then applied only to the restored test database: it added five passkey tables and their indexes, preserved all original schema objects and row counts, and left the five new tables empty. Production D1 remained read-only throughout.
- Verify the staged `api.maisontenacious.com/*` Worker route configuration, then create the required proxied DNS record and deploy only after the production backup/restore rehearsal and release approval. The existing storefront API base must remain unchanged until the new hostname is verified.
- Record the founder-confirmed physical-device registration, authentication, email-link recovery, and logout/replay tests as completed. Do not repeat them unless the final RP ID/origin configuration changes or a specific failure is found.
- The maintained commerce Worker source retires legacy six-digit verification endpoints, but that change is staged only; the currently deployed production Worker continues unchanged until a separately approved release.
