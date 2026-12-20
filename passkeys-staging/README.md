# Maison Tenacious passkeys — isolated staging

This Worker is a staging-only implementation. It is not connected to the production Worker, production D1, Postmark, Paystack, Printful, or the live storefront.

## Deployment safeguards
- Worker name: `tenacious-passkeys-staging`
- D1: `tenacious-passkeys-staging` (dedicated database)
- RP ID: `maisontenacious.com`
- Allowed origin: `https://maisontenacious.com`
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
- Add strict JSON content-type and body-size checks.
- Add per-IP and per-account rate limits for both ceremonies.
- Use opaque generic responses to avoid account enumeration.
- Ensure challenge rows are bound to the customer/credential and consumed atomically.
- Add passkey removal and recovery flows only after recent email-link reauthentication and notification.
- Review cross-origin policy and require HTTPS.
- Test synced passkeys where signature counters can remain zero.
- Confirm library's exact versioned types and response shape with a real build before deploying.
- Do not expose session tokens in URLs or logs.
