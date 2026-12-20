# Maison Tenacious — production passkey integration plan

Status: preparation branch only. No production Worker, D1 database, storefront, customer, payment, or email settings have been changed.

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
1. Reconcile the production session model first. Recommended architecture: attach the Worker to a first-party API hostname such as `api.maisontenacious.com`, then use a host-only `__Host-` Secure, HttpOnly cookie with `Path=/` and `SameSite=Lax` (no Domain attribute). The storefront and API subdomain are cross-origin but same-site, avoiding a third-party `workers.dev` cookie.
2. Update the storefront API base to the approved first-party API hostname and use `credentials: 'include'`. Add `Access-Control-Allow-Credentials: true`, exact-origin CORS for the apex and `www` storefront origins, and `Vary: Origin`. Validate `Origin` on state-changing cookie-authenticated routes and implement CSRF protection; never use wildcard CORS. Do not attach the cookie to the apex domain with a broad Domain attribute.
3. Reuse the existing production customer lookup/session validation and session issuance helpers. Do not fork customer identity logic or weaken email-link token verification.
4. Add discoverable WebAuthn authentication with user verification required, challenge expiry and atomic one-time consumption, strict origin/RP checks, credential ownership binding, rate limits, audit events, and counter handling compatible with synced passkeys (including zero counters).
5. Registration must require a currently authenticated customer session and explicit user action. Store public keys only; never store authenticator private keys.
6. Keep passkey removal disabled until one-time server-verified email-link reauthentication, customer notification, audit logging, and recovery behavior are implemented.
7. Logout must revoke the server-side session and expire the cookie. Add an automated test that replays the old cookie after logout and receives 401; clearing a browser cookie alone is not sufficient.
8. Preserve email-link recovery as the fallback. Passkey failure must not block email sign-in. Do not retire Zoho CPaaS legacy paths or alter Postmark settings as part of this change.

## Verified live D1 schema
The production D1 binding is `DB` and the database is `tenacious-commerce-db` (ID `be1d9fea-8ecc-48dc-9e00-f7900efbacff`). Read-only schema inspection confirmed:
- `customers.id` is `TEXT PRIMARY KEY`.
- `customer_sessions` has `id`, `customer_id` (FK to `customers(id)` with `ON DELETE CASCADE`), `token_hash` (unique), `expires_at`, `revoked_at`, and `created_at`.
- `customer_auth_codes` has the existing one-time email-link fields, including `consumed_at`, `failed_attempts`, and `expires_at`.

## Additive D1 migration
`migrations/production-passkeys/0001_passkeys.sql` creates only passkey-specific tables and indexes. It is deliberately not applied. Align the passkey credential `customer_id` with the verified `TEXT` customer ID and add an FK to `customers(id)` with `ON DELETE CASCADE`. Before applying, take and verify a D1 backup/restore. Do not modify or backfill existing customer/session rows.

## Mandatory acceptance tests before production deployment
- Existing email-link request, confirmation, session creation, account dashboard, orders and logout still pass.
- Existing bearer sessions remain valid during any transition window; no forced logout or session invalidation.
- Passkey registration only for the authenticated customer; duplicate registration and cross-customer binding rejected.
- Valid discoverable passkey authentication returns the correct existing customer.
- Wrong origin, wrong RP ID, expired/replayed challenge, unknown/revoked credential, invalid signature and rate limit all rejected.
- Session cookie flags verified; no token in JSON, URL, logs, localStorage or sessionStorage after migration.
- Session expiry and server-side logout replay return 401.
- CSRF and exact-origin credentialed CORS tests pass.
- Synced passkeys with zero signature counter work without weakening signature verification.
- Recovery through verified email link works on another device.
- Paystack checkout, webhook processing, Printful fulfilment and public storefront smoke tests remain unaffected.

## Isolated first-party preproduction environment
- Created separate D1 database `tenacious-passkeys-preproduction` (`066252d3-a79e-4215-b0d8-5bcf21affd94`) in WEUR and applied only the staging passkey test schema. It contains no production customer data.
- Added `passkeys-preproduction/` Worker source and a separate GitHub Actions workflow. Its RP ID is `maisontenacious.com`; its exact allowed origin is `https://passkeys-preview.maisontenacious.com`.
- The first CI run exposed stale staging-origin strings in the copied security tests (typecheck passed; tests failed before build/deploy). Those test fixtures were corrected in commit `dfe1ddf5b5c132f55cc0540d13fdd5cfb815f39a`; rerun is pending.
- The custom domain has not yet been attached. Attach it only after the isolated Worker successfully passes CI and deploys. Then provision a disposable test customer/session and exercise registration, authentication, protected-cookie session check, and logout/replay.
- This preproduction Worker uses a separate dummy customer/session schema. It validates first-party origin, WebAuthn RP ID, and cookie behavior, but it does **not** yet validate compatibility with the live production Worker's customer/session helpers.

## Deployment and rollback gates
- Take and verify a production D1 backup and preserve current Worker version/configuration.
- Deploy to a separate production-like environment first, using a test customer and separate D1.
- Run all automated and manual acceptance tests.
- Apply additive migration only after schema/backup review.
- Deploy Worker and storefront as a coordinated, reversible release; verify health and existing email-link login immediately.
- Keep passkey UI feature-flagged until live smoke tests pass. Rollback must disable passkey routes/UI without deleting passkey rows or touching customer sessions/orders.

## Current blockers
- The deployed Worker source was retrieved read-only and saved as `workers/production-snapshot/tenacious-payments.js` on this preparation branch. It is a snapshot, not yet the maintained deployment source; establish a reviewed build/release workflow before editing or deploying it.
- The exact live D1 customer/session/auth-code schema is now verified; a production D1 export/backup and restore test are still required before any migration.
- The first-party API hostname and DNS/Worker custom-domain routing must be configured and verified before cookie-based sessions can be tested end-to-end.
- Staging logout test requires an explicit post-logout session check; do not infer revocation from cookie clearing alone.
