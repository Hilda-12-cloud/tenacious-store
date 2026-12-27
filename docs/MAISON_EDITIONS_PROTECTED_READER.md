# Maison Éditions — protected digital reading

## Product decision
Maison Éditions sells paid digital publications that are read only inside the Maison Tenacious website. No PDF, EPUB, public file URL, or reusable download link is delivered to customers.

A paid purchase grants a personal, non-transferable reading licence. Access is bound to the authenticated customer account and the specific paid order.

## Security architecture
- Keep book source files private in a private object store; never place originals in the public Pages asset directory or public R2 bucket.
- Store only opaque publication IDs and metadata in public catalogue responses.
- Verify the authenticated customer session and a paid, non-refunded order on every reader bootstrap and every protected content request.
- Generate a cryptographically random, opaque licence identifier server-side. Store only a hash of any customer-visible licence code; never use the code as a bearer credential.
- Bind each licence to customer ID, order ID, publication ID, status, issued timestamp and optional revocation timestamp.
- Serve content through an authenticated Worker endpoint with short-lived, narrowly scoped reading-session tokens. Do not expose storage keys or permanent object URLs.
- Render content in a same-origin reader with restrictive CSP, no download/print controls, no raw file response, and no third-party scripts.
- Add visible and unobtrusive purchaser-specific watermarks to reader pages. Watermark identity must be privacy-conscious (for example, masked email plus licence reference).
- Rate-limit reader bootstrap and content endpoints; detect unusual concurrent sessions and excessive device churn. Prefer step-up verification and session revocation over permanent device bans.
- Record security events without logging book text, raw licence codes, session tokens, or unnecessary personal data.
- Make revocation auditable and provide a support/review path for false positives.

## Honest security boundary
Browser controls can deter casual copying and make leaked pages attributable, but cannot prevent screenshots, photography, transcription, or determined capture. Do not market the reader as copy-proof.

## Data model proposal
- digital_publications: publication metadata, publication status, private storage object key, version and timestamps.
- digital_licences: customer, order, publication, hashed licence code, status and timestamps; unique constraint on code hash and appropriate order/publication entitlement.
- digital_reading_sessions: licence, hashed session identifier, expiry, last activity and revocation timestamps.
- digital_reading_progress: customer, publication, progress position and updated timestamp.
- digital_bookmarks: customer, publication, location, optional private note and timestamps.

All customer-owned records must be scoped by the authenticated customer ID in the Worker, never by a client-supplied customer ID. Administrator endpoints require an explicit administrator role check.

## Payment and fulfilment boundaries
- Reuse the existing verified payment result and order ownership checks; never accept a client claim that an order is paid.
- Do not alter Paystack currencies, credentials, payment settings, or the existing Printful product/variant/SKU/fulfilment mappings.
- Do not grant a licence on payment initialization, pending, failed, abandoned, or refunded orders.
- Use idempotent licence issuance keyed to the paid order and publication.
- Keep this feature isolated from the unfinished shipping/returns PR.

## Reader experience
- Customer library shows only active licences belonging to the signed-in customer.
- Reader supports resume position, bookmarks, private notes, and accessible text layout.
- No download/export/print endpoint or public asset path.
- Customer support can investigate access problems without revealing the source file.

## Delivery gates
1. Inspect and map the current production payment Worker routes, authentication/session model, D1 schema and private object-storage options.
2. Implement additive D1 migration and Worker routes on a dedicated feature branch.
3. Add private publication storage and admin-only publication management; do not upload any real book until rights and source files are confirmed.
4. Add customer library and protected reader UI.
5. Test paid/unpaid/refunded orders, cross-account access, expired/revoked licences, replayed tokens, concurrency, rate limits, XSS/CSP, and object-store access isolation.
6. Run existing locale and browser suites, including Hilda preview knowledge updates.
7. Deploy only to isolated preview Worker/D1/storage first. Production migration and deployment require a separate release decision.

## Not yet enabled
This specification does not create or issue licences, expose book content, change payment processing, or deploy anything to production. The feature remains unavailable until the implementation and isolated security tests pass.
