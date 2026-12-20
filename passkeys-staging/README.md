# Maison Tenacious passkeys — isolated staging

This Worker is a staging-only implementation. It is not connected to the production Worker, production D1, Postmark, Paystack, Printful, or the live storefront.

## Deployment safeguards
- Worker name: `tenacious-passkeys-staging`
- D1: `tenacious-passkeys-staging` (dedicated database)
- RP ID: `tenacious-passkeys-staging.hildaocran3.workers.dev`
- Allowed origin: `https://tenacious-passkeys-staging.hildaocran3.workers.dev`
- Do not add a production custom domain or route.
- Do not deploy until the local build, type-check, and security review pass.
- The staging D1 has its own minimal `customers` and `customer_sessions` tables. It does not share production sessions.

## API
- POST `/customer/passkeys/register/options` — requires a valid staging Bearer session.
- POST `/customer/passkeys/register/verify` — verifies and stores a credential for that session's customer.
- POST `/customer/passkeys/authenticate/options` — starts authentication by email.
- POST `/customer/passkeys/authenticate/verify` — verifies the assertion and issues a 30-day staging session.

## Important integration boundary
The production customer session uses the same SHA-256 bearer-token hash pattern. The staging Worker deliberately checks only staging D1. Production sessions cannot authenticate against staging and staging sessions cannot authenticate against production. A later integration must be deployed as a reviewed change to the production Worker and must reuse its existing `customerSession` / session-creation helpers.

## Security review items before deployment
- Strict JSON content-type and 64 KiB body-size checks are implemented.
- D1-backed rate limits are implemented per IP, per registered customer during registration, and per credential during authentication.
- Authentication options use discoverable credentials and do not return account-specific credential lists.
- Challenge rows are single-use with expiry; review atomic consumption and customer binding in the next test pass.
- Add passkey removal and recovery flows only after recent email-link reauthentication and notification.
- Review cross-origin policy and require HTTPS.
- Test synced passkeys where signature counters can remain zero.
- Run the current CI type-check/build and add ceremony-level tests before deploying.
- Build a same-origin staging test page on this Worker hostname; do not use the production storefront origin for staging WebAuthn.
- Do not expose session tokens in URLs or logs.
