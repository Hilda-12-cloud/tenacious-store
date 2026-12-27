# HILDA — The @TENACIOUS AI Concierge

The storefront concierge is a static-site client for the existing Cloudflare
Worker. It does not create, deploy, or modify a Worker and does not connect to
the payments Worker.

## Connection

- Production API base: `https://tenacious-hilda-ai.hildaocran3.workers.dev`.
- This preview branch uses the isolated preview API: `https://tenacious-hilda-preview.hildaocran3.workers.dev`.
- The preview Worker has its own AI binding and allowlisted preview origin; the production Worker is not changed by preview testing.
- Chat: `POST /chat`
- Health: `GET /health`
- The client sends the selected locale (`en`, `fr`, `es`, `de`, `pt`, `tw`, or
  `ar`), up to 8 recent user/assistant messages, and the current pathname as
  `pageContext`.
- The Worker must permit browser requests from `https://maisontenacious.com`
  and `https://www.maisontenacious.com` if both site hostnames are served.
  The deployed health endpoint currently reports AI configured, and the chat
  endpoint accepts the official `https://maisontenacious.com` origin.

The browser bundle contains the public API URL only; it has no API key or
credential. Hilda is loaded by `language.js`, which is present on the
customer-facing pages, including Journal pages. The UI follows the saved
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

The production Hilda Worker is managed separately in Cloudflare and is
not changed by this preview branch. The isolated preview Worker source is
versioned at `workers/hilda-preview/index.js` and deployed as
`tenacious-hilda-preview`. This branch's `hilda.js` calls that preview
endpoint, whose allowlist includes the current Cloudflare Pages branch alias.
The preview knowledge includes the current live-rate Express rules, restricted
Printful destinations, and the made-to-order returns policy.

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

Run the browser suite with `npm run test:browser`. The Pages workflow runs this
suite on pull requests and before publishing `main`, including the Twi
translation coverage gate. The `main` deployment job waits for those checks.
GitHub Pages must use the GitHub Actions publishing source for the gate to
control production deployment; a repository admin must select it in Settings
> Pages > Build and deployment > Source.
Hilda's UI tests stub the Worker for deterministic checks of payloads,
conversation context, locale switching, Arabic direction, and error handling.
After deployment, verify the live service by sending a request from an approved
origin; requests without the official Origin are rejected by the deployed
service. A healthy `/health` response is not by itself proof of a successful
conversation, and the mocked browser tests do not replace a live conversation
check.

Worker credentials, AI bindings/model configuration, CORS allowlists, rate
limits, request validation, and server-side retention are managed in the
existing Cloudflare Worker and are outside this static-site repository. The
deployed `/health` response reports `aiConfigured: true`; no credentials are
needed in this repository. Confirm Worker data-retention policy and any
knowledge-base changes with its operator; this frontend does not independently
verify that knowledge base or the accuracy of generated answers.
