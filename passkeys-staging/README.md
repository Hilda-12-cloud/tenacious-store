# Maison Tenacious passkeys — isolated staging

This Worker is a staging-only implementation. It is not connected to the production Worker, production D1, Postmark, Paystack, Printful, or the live storefront.

## Deployment safeguards
- Worker name: `tenacious-passkeys-staging`
- D1: `tenacious-passkeys-staging` (dedicated database)
- RP ID: `tenacious-passkeys-staging.hildaocran3.workers.dev`
- Allowed origin: `https://tenacious-passkeys-staging.hildaocran3.workers.dev`
- Do not add a production custom domain or route.
- The GitHub Actions workflow runs type-checks, security tests, and a Wrangler build on pushes to this staging branch. When the repository secret `CLOUDFLARE_API_TOKEN` is available, it also deploys this isolated Worker and checks its `/health` endpoint.
- The staging D1 has its own minimal `customers` and `customer_sessions` tables. It does not share production sessions.

## API
- POST `/customer/passkeys/register/options` — requires a valid staging Bearer session.
- POST `/customer/passkeys/register/verify` — verifies and stores a credential for that session's customer.
- POST `/customer/passkeys/authenticate/options` — starts discoverable-credential authentication; it does not require an email address.
- POST `/customer/passkeys/authenticate/verify` — verifies the assertion and issues a 30-day `Secure; HttpOnly; SameSite=Strict` staging session cookie (the raw session token is not returned in JSON).
- GET `/customer/session` — validates the protected cookie against the staging session table and returns minimal account identity.
- POST `/customer/logout` — revokes the current staging session in D1 and expires the protected cookie.
- Registration accepts the short-lived test bootstrap Bearer token or the protected staging session cookie. The production integration must use the existing production cookie/session conventions after a separate review.

## Important integration boundary
The production customer session uses the same SHA-256 bearer-token hash pattern. The staging Worker deliberately checks only staging D1. Production sessions cannot authenticate against staging and staging sessions cannot authenticate against production. A later integration must be deployed as a reviewed change to the production Worker and must reuse its existing `customerSession` / session-creation helpers.

## Security review items before production integration
- Strict JSON content-type and 64 KiB body-size checks are implemented.
- D1-backed rate limits are implemented per IP, per registered customer during registration, and per credential during authentication.
- Authentication options use discoverable credentials and do not return account-specific credential lists.
- Challenge rows are single-use with expiry; verify atomic consumption and customer binding with ceremony-level tests.
- Do not enable passkey removal/revocation until a real, one-time, server-verified email-link reauthentication proof and customer notification are integrated. A recent session or client-supplied flag is not sufficient.
- Add logout/session lifecycle checks and verify cookie round-tripping on multiple physical devices.
- Keep cross-origin policy restricted and require HTTPS.
- Test synced passkeys where signature counters can remain zero.
- Test registration, authentication, expiry, replay rejection, throttling, and session isolation in staging.
- Use the same-origin staging test page on this Worker hostname; never use the production storefront origin for staging WebAuthn.
- Do not expose session tokens in URLs or logs.
- Do not connect passkeys to production until staging acceptance tests and a separate production-change review are complete.
