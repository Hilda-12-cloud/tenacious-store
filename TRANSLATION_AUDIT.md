# Storefront translation audit

## Scope and method

`tests/translation-coverage.py` scans all 54 non-admin customer-facing HTML
pages, including all 22 Journal stories. It normalizes text nodes and checks
text, image alt text, titles, placeholders, ARIA labels/descriptions, and meta
descriptions against `locales/en.json`. Script, style, noscript, explicitly
untranslated elements, and customer-generated message content are excluded.
Brand-only names, currency labels, prices, sizes, and decorative symbols are
treated as language-independent.

The JSON report includes static coverage by page and language plus each exact
untranslated string, its page occurrences, and the target languages missing
it. JavaScript-generated copy is not yet exhaustively inventoried by this
scanner.

## Current status — 1 December 2026

- The English catalog had 2,620 keys before the concierge additions and now
  has 2,636. Twi now has 383 corresponding entries, including 16 new Hilda UI
  translations; 2,253 English keys are still missing. The existing Twi values
  are not all quality-reviewed, and no fluent Twi speaker has reviewed the
  catalog in this work.
- The latest coverage run reports 229/2,299 distinct customer-facing strings
  translated into Twi (10.0%), covering 471/2,657 occurrences. It reports
  2,070 untranslated distinct strings and 2,186 untranslated occurrences.
  These are static storefront measurements, not translation-quality scores.
- The five release locales continue to have full catalog parity; Arabic
  language switching retains `dir="rtl"`.
- Hilda's static frontend has been integrated with the pre-existing AI Worker.
  The Worker health check reports `aiConfigured: true`; real requests using
  the official site origin returned replies for all seven language codes.
  This does not establish Twi or Arabic response quality, Worker knowledge
  base accuracy, or successful operation through the changed website.
- Do not deploy this work as a completed release while Twi coverage and
  fluent-speaker review remain outstanding.

## Findings

## Final release update

- Final static scan: 54 customer-facing pages, 3,185 text/attribute
  occurrences, 2,299 distinct language-dependent strings.
- English source indexing: 2,299/2,299 distinct strings (100%); zero static
  strings remain unindexed.
- Dynamic customer-facing message scan: zero missing dynamic entries.
- Release locales: French 100.0%, Spanish 100.0%, German 100.0%,
  Portuguese 100.0%, and Arabic 100.0%.
- Arabic has `lang="ar"` and `dir="rtl"` support, with LTR restoration
  verified by the browser suite.
- Twi remains intentionally pending for fluent-speaker review and is not
  included in the completed five-locale release gate. Current measured
  Twi static coverage is 10.0%.
- All five release locale JSON catalogs have key parity and matching
  placeholders. Twi key parity is incomplete and Twi release is blocked.

- Each locale contains 351 keys. The locale test verifies key parity,
non-empty values, non-English copy for indexed customer-facing strings, and
matching interpolation placeholders. This establishes catalog integrity,
not complete storefront coverage.
- The latest static scan finds 3,185 text/attribute occurrences across 54
  pages. Of 2,439 distinct language-dependent strings, 219 are translated
  per target locale (9.0%). The other 2,220 distinct strings (2,457
  occurrences) are unindexed and untranslated in all six target languages.
- There are 2,544 distinct strings before the scanner's 105
  language-independent terms are removed. Indexed catalog counts therefore
  should not be read as end-to-end page coverage.
- The large tote and Sherpa blanket pages retain complete static coverage in
  all six non-English locales (28/28 and 27/27 distinct strings). In the 22
  named root product pages measured individually, the other 20 remain
  incomplete.
- The untranslated inventory includes product descriptions, features,
  specifications, variants, image alt text, policy pages, Journal stories,
  Tenacious Circle content, country names, forms, accessibility text, and
  document titles. The complete exact static inventory and per-page/per-locale
  counts are emitted by `tests/translation-coverage.py`.
- Known dynamically inserted copy is not exhaustively scanned. Existing
  browser tests verify translated native dialogs, but customer account and
  messaging statuses, labels, validation, and server-provided error text
  still need a complete dynamic-string inventory. User-generated names,
  posts, messages, email addresses, and order references must remain excluded.

The existing work adds translations for confirmation/prompt messages,
translates native dialogs, and includes static Journal `.post-content` copy
while retaining the exclusion for customer-generated community posts. This
update makes the coverage report identify exact static gaps by page and
language. It does not complete the requested storefront translation.

## Release status

Phase 1 is incomplete; Phases 2–4 are not complete. Translation coverage is
incomplete. The most recent full browser run covered desktop Chromium and
mobile Chromium: 12 tests passed and the translation-coverage gate failed in
both projects because 2,220 static strings remain unindexed. Locale
parity/placeholders, language switching and persistence, currency/cart
independence assertions, native-dialog translation, RTL checks, and the
existing tote/blanket product checks passed in that run. No deployment
conditions are satisfied.

No target-language copy has received a fluent-speaker review in this task.
Twi and all other locale content require appropriate linguistic review;
Twi specifically requires review by a fluent Twi speaker. No commit, pull
request, merge, or deployment was made because the release coverage gate
fails. Do not merge or deploy until all phases, quality reviews, and required
desktop/mobile tests pass.
