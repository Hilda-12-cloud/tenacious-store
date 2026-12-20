# Maison Tenacious Passkeys — Staging Implementation Plan

## Scope and safety boundary

This branch is an isolated preparation area for optional WebAuthn passkeys on the Maison Tenacious customer account. It does not change the production Worker, production D1 database, production secrets, checkout, Paystack, Printful, customer sessions, Postmark email links, or Zoho services.

The existing email-link flow remains the primary recovery path and must continue working. Legacy six-digit OTP routes remain untouched until a separate, fully tested cutover decision.

## Verified current architecture

- Storefront account page: `account.html`.
- Account client: `customer-account.js`.
- The client calls the Worker at `https://tenacious-payments.hildaocran3.workers.dev`.
- Existing email-link routes: `POST /customer/auth/request-link` and `POST /customer/auth/confirm-link`.
- Existing protected profile route: `GET /customer/me`.
- Existing logout route: `POST /customer/logout`.
- Customer session token is stored in sessionStorage under `tenaciousCustomerSession` and sent as a Bearer token.
- Existing D1 tables include `customers`, `customer_sessions`, `customer_auth_codes`, and `customer_auth_rate_limits`.
- No passkey/WebAuthn credential table or passkey route was found in the inspected production Worker.
- Production Worker deployment observed during inspection: version `62022c9e-df4d-4fe1-a00c-cd553660965c`, 100% traffic.

## Proposed implementation

Use the maintained `@simplewebauthn/server` package for server-side WebAuthn option generation and response verification, and `@simplewebauthn/browser` for browser ceremony handling. Pin and test exact package versions in the Worker build rather than relying on floating latest versions.

### New isolated data model

Add a passkey credential table only in the staging D1 database. Suggested fields:

- `id`: internal primary key.
- `customer_id`: foreign key to the staging customer record.
- `credential_id`: unique Base64URL credential identifier.
- `public_key`: public-key bytes encoded for D1 storage.
- `counter`: authenticator signature counter.
- `transports`: JSON-encoded transport hints.
- `device_type` and `backed_up`: authenticator metadata.
- `created_at`, `last_used_at`, and optional user-facing label.

Add a separate short-lived challenge table with operation type, customer binding, challenge hash/value, expiry, consumed timestamp, and creation timestamp. Challenges must be single-use and short-lived. Do not store private keys.

### Proposed API routes

All routes must use the isolated staging Worker and staging D1 binding.

- `POST /customer/passkeys/registration/options` — requires a valid existing customer session.
- `POST /customer/passkeys/registration/verify` — requires the same authenticated customer and a valid outstanding registration challenge.
- `POST /customer/passkeys/authentication/options` — begins email-first authentication for the specified account without revealing whether it exists.
- `POST /customer/passkeys/authentication/verify` — verifies the assertion and issues the same kind of customer session used by existing account routes.
- A protected list/delete flow may be added after the core ceremonies pass testing. Deletion must require recent email-link confirmation and notify the account email.

### Relying-party restrictions

- RP ID: `maisontenacious.com`.
- Allowed origin: `https://maisontenacious.com`.
- Add `https://www.maisontenacious.com` only after confirming that it is an intentional canonical storefront origin.
- Verify challenge, ceremony type, exact origin, RP ID, credential ownership, signature, user-presence and user-verification policy.
- Handle synced passkey counters correctly; a zero counter is not automatically a failed assertion.
- Use cryptographically random server-generated challenges and bind them to the customer and ceremony.
- Rate-limit options and verification endpoints.
- Never accept a client-supplied customer ID as proof of identity.
- Registration requires an existing authenticated email-link session; no unauthenticated passkey enrollment.
- Keep error responses generic where account enumeration is possible.

## Frontend experience

After the backend endpoints are ready and tested, add a passkey section to the authenticated My Account dashboard:

- “Create a passkey” after email-link sign-in.
- “Sign in with a passkey” on the sign-in card.
- A clear message when the current browser/device does not support WebAuthn.
- Keep “Send sign-in link” available as fallback.
- Provide safe recovery guidance if a passkey is lost.

Do not ship visible buttons until their matching staging endpoints are functional.

## Required staging isolation

Before running mutating tests:

1. Create a separate Worker (for example, `tenacious-passkeys-staging`) with no production custom domain or production traffic.
2. Create a separate D1 database and bind it only to that staging Worker.
3. Copy only synthetic test customer records; do not copy real customer personal data.
4. Configure staging CORS to allow only the staging preview origin and the explicit local test origin.
5. Configure a separate Postmark test sender/stream or suppress real outbound messages during tests. Do not reuse or expose production secrets.
6. Verify that every staging storefront API URL points to the staging Worker.
7. Confirm the staging Worker has no Paystack, Printful, production D1, or production email bindings unless a specific isolated test requires them.

## Acceptance tests

- Registration succeeds only for a customer with a valid email-link session.
- Registration challenge expires and cannot be replayed.
- A credential cannot be attached to a different customer.
- Authentication succeeds with a valid passkey and creates a normal customer session.
- Invalid signatures, wrong origins, wrong RP IDs, expired/replayed challenges, and unknown credentials fail safely.
- Synced passkeys with a zero counter are handled according to WebAuthn library guidance.
- Rate limits work without disclosing account existence.
- Removing a passkey requires recent email verification and triggers an account notification.
- Email-link sign-in, profile, orders, logout, and recovery continue to work.
- Preview cannot reach production customer-auth endpoints during tests.
- No changes occur to payment, fulfilment, loyalty, invoices, Zoho Mail, or Postmark production settings.

## Release gate

No production D1 migration, Worker deployment, production secret change, Pages production change, or legacy OTP retirement is authorised by this staging plan. Those require a separate review after staging tests and explicit approval.
