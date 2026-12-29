# HILDA — The Maison Guide

Hilda is the public Maison Guide. She welcomes visitors through the approved
single architectural doorway — “No address. It finds you.” — and helps them
navigate the existing storefront, Maison Passport, Atelier Journal, and other
verified customer journeys. The doorway does not contain themed rooms. Hilda
answers verified general brand, product, shipping, returns, and policy
questions. She is distinct from the authenticated Personal Concierge, which
uses customer-selected preferences and the active catalogue for individual
shopping guidance.

## Connection

- Production API base (unchanged): `https://tenacious-hilda-ai.hildaocran3.workers.dev`
- Private preview API base: `https://tenacious-hilda-preview.hildaocran3.workers.dev`
- The preview Worker source is maintained at `workers/hilda-preview/index.js`.
  It is an isolated service with the AI binding and preview-only origin allowlist.
  It contains the approved single-door House, Maison product names, six-locale
  guidance and current shipping/returns knowledge. The Twi catalogue is preserved but is not offered until reviewed. It does not change the
  production Hilda Worker.
- Chat: `POST /chat`
- Health: `GET /health`
- Chat: `POST /chat`
- Health: `GET /health`
- The client sends the selected locale (`en`, `fr`, `es`, `de`, `pt`, or
  `ar`), up to 8 recent user/assistant messages, and the current pathname as
  `pageContext`. Dutch (`nl`) is not a supported selector locale.
- The Worker must permit browser requests from `https://maisontenacious.com`
  and `https://www.maisontenacious.com` if both site hostnames are served.
  The deployed health endpoint currently reports AI configured, and the chat
  endpoint accepts the official `https://maisontenacious.com` origin.

The browser bundle contains the public API URL only; it has no API key or
credential. Hilda is loaded by `language.js`, which is present on customer-facing pages,
including the Maison House and the Personal Concierge page. On the private
preview hostname, the client calls the isolated preview Worker; local browser
tests use a deterministic preview fixture. The production site continues to
use the existing production Hilda Worker. The UI follows the saved
website language, changes direction for Arabic, and keeps chat history only in
page memory. Reloading or leaving the page clears that client-side history.
Messages are sent to the AI service to generate replies; visitors are told not
to share passwords or payment-card details. The frontend does not read accounts,
orders, cart contents, or payment information.

## Customer communication policy

Hilda must answer product and store questions using verified storefront,
shipping, returns, checkout, and payment information. For questions that need
human assistance, use this exact English escalation (translate it naturally
for the selected site language):

> For further assistance, please contact our dedicated support team at
> support@maisontenacious.com. Our team handles customer enquiries through
> email.

The only public support address is `support@maisontenacious.com`. Do not
provide personal email addresses or telephone numbers, suggest calls, promise
email sending or ticket creation, or direct customers to WhatsApp, SMS,
Telegram, social messaging, or personal contact. The storefront keeps a
visible mail link to the approved support address. Its client also replaces
recognized non-approved contact details in generated replies with the
localized email escalation.

The production Hilda Worker source is now staged at
`workers/hilda-production/index.js` with its AI-only deployment configuration
in `workers/hilda-production/wrangler.toml`. It has not yet been deployed; the
live Worker remains unchanged until the coordinated release gate is approved. The private storefront preview also uses local,
sample-only customer data from `maison-preview-demo.js`; its Hilda preview copy
must remain aligned with the same approved single-door House language. The isolated preview Worker carries the approved
single-door House concept and assistant-role knowledge. Its preview deployment
is separate from the existing production Worker. Before the coordinated
production release, deploy and verify the staged production Hilda source with
the approved House journey, the 22 Maison customer-facing product names
(including The Folio), current catalogue and policy facts, and the six
currently supported locales. Twi remains preserved but unavailable pending review. Its release tests verify the single doorway, no retired
room names, email-only support, and live-rate-only Express guidance. Preserve
the public support-address-only rule and do not imply access to customer
accounts or order data.

## Request and response

```json
{
  "language": "en",
  "messages": [
    { "role": "user", "content": "Hello Hilda" }
  ],
  "pageContext": "/"
}
```

Successful responses must contain a non-empty `reply` string. `assistant` and
`model` may be returned by the Worker; the client displays the reply and does
not fabricate a response when the Worker is unavailable. Requests time out
after 35 seconds, and the customer receives a localized retry/support message.

## Local checks and deployment

Run the browser suite with `npm run test:browser`. The Language observer
workflow runs the browser suite on pull requests alongside the Hilda syntax/knowledge checks and supported-locale validation. Twi catalogue integrity remains checked separately; its incomplete static-copy coverage does not block this release while Twi is unavailable. It is validation-only and does
not publish a site. Cloudflare Pages is the authoritative production host for
`maisontenacious.com`; its Git-connected production deployment is controlled
separately through the Cloudflare Pages project. The coordinated release
runbook pauses automatic production deployments before merging, then triggers
a verified Pages deployment only after the commerce Worker and Hilda are ready.
Hilda's UI tests stub the Worker for deterministic checks of payloads,
conversation context, locale switching, Arabic direction, and error handling.
After deployment, verify the live service by sending a request from an approved
origin; requests without the official Origin are rejected by the deployed
service. A healthy `/health` response is not by itself proof of a successful
conversation, and the mocked browser tests do not replace a live conversation
check.

Production Hilda's versioned source is maintained at
`workers/hilda-production/index.js`, with its AI binding and runtime settings
in `workers/hilda-production/wrangler.toml`. The AI binding is provided by
Cloudflare; no AI credentials or secret values are stored in this repository.
CORS allowlists, request validation, rate limits, and the email-only support
policy are enforced in the Worker source. Trace collection remains disabled
for privacy. The deployed `/health` response reports `aiConfigured: true`; a
healthy response is not proof of a successful conversation, so complete a
harmless live conversation check after the gated deployment.

## Personal Concierge preview service

- Isolated AI Worker: `https://tenacious-concierge-preview.hildaocran3.workers.dev`
- Source: `workers/preview/personal-concierge.js`
- Endpoint: `POST /recommend` (AI binding; exact private-preview origin only)
- The preview service receives only the visitor's chosen Style Mirror fields and request text. It uses a curated sample catalogue, validates every recommended product key against that catalogue, and does not read production customer records, order data, D1, or payments.
- Preview recommendations are AI-assisted but are not live-stock, live-price, fit, or delivery confirmations. The production Personal Concierge uses the existing authenticated customer API, saved customer preferences, and active catalogue.
