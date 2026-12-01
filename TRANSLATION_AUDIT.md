# Twi translation audit

## Recovered checkpoint

The reported 97.1% checkpoint was not recoverable. The checked-out branch,
repository history, unreachable Git objects, and previous session record did
not contain a near-complete catalog. The verified starting point was 383 Twi
keys out of 2,636 English keys, with 2,253 missing.

The original 383 Twi entries were retained except for two corrections: the
official “Resilient by Choice.” slogan and a fabric-weight value whose
measurement had been lost. The 2,253 missing entries were filled using
machine translation into Akan (`ak`), with targeted fixes for detected
formatting and untranslated copy. This is a technical completion checkpoint,
not fluent-speaker certification.

## Automated audit

The latest `tests/translation-coverage.py` run reports:

- Catalog: 2,636 English keys and 2,636 Twi keys; 0 missing, 0 extra, and
  0 empty values.
- Integrity: 0 placeholder, HTML-tag, format-token, numeric,
  measurement-symbol, currency, or unapproved exact untranslated-value
  mismatches.
- Static storefront: 54 HTML pages; 2,663/2,663 language-dependent text
  occurrences and 2,306/2,306 distinct strings have non-identical Twi
  catalog values (100% by this automated criterion).
- Dynamic strings: 0 missing Twi entries.
- Hilda interface: all 17 identified UI strings have Twi entries.

The audit exempts explicitly recognized brands, product/model names, currency
and size labels, and other language-independent values. A translated value
can still contain awkward or partially untranslated wording; automated
coverage does not assess grammar, idiom, tone, or meaning. No fluent Ghanaian
Twi speaker has reviewed this catalog. Such review remains necessary before
describing the copy as fluent or quality-certified.

## Tests

The complete configured Playwright suite passed: 28/28 tests (14 desktop
Chromium and 14 mobile Chromium). It includes Twi storefront/product copy and
price preservation, seven-language switching, Hilda Twi/Arabic language
propagation and conversation-context retention, Arabic RTL, and cart/currency
stability. Hilda browser tests use a mocked Worker; they verify request
language/context handling, not the fluency of real Worker replies.

JavaScript syntax checks, Python syntax validation, JSON parsing and duplicate
key checks, translation integrity assertions, and `git diff --check` passed.
The repository has no dedicated checkout/payment end-to-end test in its
configured Playwright suite. No payment, checkout, Printful, shipping, order,
or account implementation files were changed.

## Deployment

Production deployment and live-site verification are pending. Do not treat
the automated 100% result as evidence of fluent Twi or as a substitute for
review by a fluent speaker.
