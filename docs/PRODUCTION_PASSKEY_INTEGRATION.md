# Maison Tenacious — production passkey integration plan

Status: preparation branch only. No production Worker, D1 database, storefront, customer, payment, or email settings have been changed.

## Verified production constraints
- The live account page is `account.html` + `customer-account.js`.
- The page currently stores the customer session in `sessionStorage` under `tenaciousCustomerSession` and sends it as a Bearer token to the production Worker.
- Existing email-link authentication must remain available.
- Staging passkeys are scoped to `tenacious-passkeys-staging.hildaocran3.workers.dev` and its isolated D1. Staging credentials cannot be reused on the live domain.
- Production passkeys must use RP ID `maisontenacious.com` and allowed origin `https://maisontenacious.com` (and explicitly decide whether `www.maisontenacious.com` is also an allowed origin; RP ID remains the registrable domain).
- Existing customer IDs must be the association key. Never create duplicate customer records during passkey registration.

## Required implementation design
1. Reconcile the production session model first. The preferred target is a host-only `__Host-` Secure, HttpOnly, SameSite=Lax/Strict cookie on the storefront origin. Keep email-link sign-in functional while migrating the dashboard from sessionStorage/Bearer to same-origin cookie-authenticated requests. Do not set Domain on a __Host cookie.
2. Because the current account page calls the Worker on `tenacious-payments.hildaocran3.workers.dev`, move customer-account API calls behind same-origin `/api` routes or a same-origin Worker route before relying on host-only cookies. If cross-origin cookies are unavoidable, explicitly design credentialed CORS, exact-origin allowlisting, CSRF protection and cookie policy; wildcard CORS is forbidden.
3. Reuse the existing production customer lookup/session validation and session issuance helpers. Do not fork customer identity logic or weaken email-link token verification.
4. Add discoverable WebAuthn authentication with user verification required, challenge expiry and atomic one-time consumption, strict origin/RP checks, credential ownership binding, rate limits, audit events, and counter handling compatible with synced passkeys (including zero counters).
5. Registration must require a currently authenticated customer session and explicit user action. Store public keys only; never store authenticator private keys.
6. Keep passkey removal disabled until one-time server-verified email-link reauthentication, customer notification, audit logging, and recovery behavior are implemented.
7. Logout must revoke the server-side session and expire the cookie. Add an automated test that replays the old cookie after logout and receives 401; clearing a browser cookie alone is not sufficient.
8. Preserve email-link recovery as the fallback. Passkey failure must not block email sign-in. Do not retire Zoho CPaaS legacy paths or alter Postmark settings as part of this change.

## Additive D1 migration
`migrations/production-passkeys/0001_passkeys.sql` creates only passkey-specific tables and indexes. It is deliberately not applied. Before applying, verify live D1 table names, customer ID type, foreign-key policy, backup/restore and rollback. Do not modify or backfill existing customer/session rows.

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

## Deployment and rollback gates
- Take and verify a production D1 backup and preserve current Worker version/configuration.
- Deploy to a separate production-like environment first, using a test customer and separate D1.
- Run all automated and manual acceptance tests.
- Apply additive migration only after schema/backup review.
- Deploy Worker and storefront as a coordinated, reversible release; verify health and existing email-link login immediately.
- Keep passkey UI feature-flagged until live smoke tests pass. Rollback must disable passkey routes/UI without deleting passkey rows or touching customer sessions/orders.

## Current blockers
- Production Worker source and its deployed routing/configuration must be retrieved and reviewed in a usable source form before modifying it.
- Exact live D1 schema and backup/restore must be inspected before migration.
- Production-like environment and same-origin routing decision are not yet verified.
- Staging logout test requires an explicit post-logout session check; do not infer revocation from cookie clearing alone.
