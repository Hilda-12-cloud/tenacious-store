# Locale translation audit

Updated: 2026-12-30

## Summary

- Canonical source: `locales/en.json` (3058 strings in the current source).
- Supported selector order: en, fr, es, pt, ar, de. Twi remains withheld from the selector pending fluent review; Dutch is not offered.
- French, Spanish, Portuguese, Arabic, and German each contain all 3058 English keys. The Twi catalogue now also contains all 3058 keys, with no missing keys, extra keys, or empty values.
- Exact source-identical values in the current catalogs: fr 116, es 168, tw 136, pt 139, ar 124, de 142. The Twi catalogue has zero numeric-token mismatches; other locales retain numeric-token differences for manual review, often because of locale-specific formatting. This is a structural comparison only; it does not prove that all other translations are fluent or correct.
- The Twi catalogue now passes structural coverage against all 3058 English keys, including the latest Maison service label and product-title entries. Official Maison product names remain unchanged. Structural completeness does not certify fluency: Twi remains hidden from customers until a fluent Ghanaian Akan reviewer completes the human review and Hilda language QA.
- The current six-language release remains unchanged. Do not describe Twi as customer-ready or add it to the selector until fluent review and full storefront/Hilda browser coverage pass.
- Standard product measurements, currency codes, identifiers, brand names, and prices may intentionally remain unchanged.
- No locale content was sent to an external translation service by this audit.
- This script verifies structure and detectable integrity only. It cannot certify grammar, idiom, policy meaning, product accuracy, or AI response quality.

## Catalog results

| Locale | Keys | Missing keys | Extra keys | Empty values | Values identical to source key |
| --- | ---: | ---: | ---: | ---: | ---: |
| en | 3058 | 0 | 0 | 0 | 3058 |
| fr | 3058 | 0 | 0 | 0 | 96 |
| es | 3058 | 0 | 0 | 0 | 146 |
| tw | 3058 | 0 | 0 | 0 | 180 |
| pt | 3058 | 0 | 0 | 0 | 117 |
| ar | 3058 | 0 | 0 | 0 | 104 |
| de | 3058 | 0 | 0 | 0 | 119 |

## Human review status

The script considers a value human-reviewed only when `locales/translation-review.json` records a reviewer, review date, and that exact source key under `reviewedKeys`. No machine translation or unreviewed value is treated as approved. Catalogs with no valid review record are reported as unreviewed.

Expected private manifest format:

```json
{
  "locale-code": {
    "reviewer": "Owner-approved fluent reviewer",
    "reviewedAt": "YYYY-MM-DD",
    "reviewedKeys": ["English source key"]
  }
}
```

Keep the manifest and translations in the owner-controlled repository. Review each value against the English source before adding its key. Never mark missing, machine-generated, or unchecked values as reviewed.

## Known review limitations

- Twi has not been certified by a fluent Ghanaian Akan reviewer. Unidiomatic phrases and English technical wording still require human correction; the new Maison services label is `Maison Nnwuma` and should be included in that review.
- Structural checks do not replace a line-by-line human audit of French, Spanish, Portuguese, Arabic, or German.
- Exact customer-facing values that remain equal to English are candidates for review, but may be proper names, technical labels, or intentionally shared copy.
- Numeric-token differences require review, not automatic rewriting; prices, specifications, and currency must remain source-accurate.
- Dutch is not offered in the selector; it may be added only after a complete locale catalog matches the English keys and receives human review.

## Examples requiring inspection

### en

No sampled structural examples.

### fr

- unchanged: `+233...`, `10 — $72.00`, `12 — $74.00`, `14 — $74.00`, `16 — $76.00`
- numericDifferences: `0 / 2,000`, `11 oz — $34.00`, `13″ — $58.00`, `15 oz — $36.00`, `15″ — $60.00`
- brandMismatches: `An unmistakable @TENACIOUS presence.`

### es

- unchanged: `+233...`, `0 / 2,000`, `10 — $72.00`, `12 — $74.00`, `14 — $74.00`
- numericDifferences: `4T — $73.00`, `Fabric weight: 7.5 oz./yd.² (254 g/m²)`, `Fabric weight: 9.08 oz./yd.² (308 g/m²)`, `Travel Mug 25 oz Right`, `USD 0.00`
- entityDifferences: `01. Order Processing & Production`, `02. Change of Mind & Customer Preferences`, `04. Size & Colour Exchanges`, `05. Order Cancellations & Modifications`, `09. Contact & Customer Support`

### tw

- unchanged: `+233...`, `-$0.00`, `0 / 2,000`, `10 — $72.00`, `12 — $74.00`

### pt

- unchanged: `+233...`, `10 — $72.00`, `12 — $74.00`, `14 — $74.00`, `16 — $76.00`
- numericDifferences: `0 / 2,000`, `11 oz — $34.00`, `15 oz — $36.00`, `20 oz — $38.00`, `Burgundy — $64.00`
- brandMismatches: `An unmistakable @TENACIOUS presence.`

### ar

- unchanged: `+233...`, `10 — $72.00`, `12 — $74.00`, `14 — $74.00`, `16 — $76.00`
- numericDifferences: `0 / 2,000`, `0 ITEMS`, `09. Customer Rights`, `15 oz — $36.00`, `15″ — $60.00`
- entityDifferences: `01. Order Processing & Production`, `04. Size & Colour Exchanges`, `09. Contact & Customer Support`, `At @Tenacious, we believe that resilience is not measured by how quickly one moves, but by the willingness to keep moving with intention. Every season has its purpose. Every experience contributes to the person we become.`, `GOLD, POWER & THE ART OF CONTRAST`
- brandMismatches: `@TENACIOUS exists at the intersection of fashion, culture and personal evolution. We believe what you wear can become part of the language you use to tell the world who you are.`, `@TENACIOUS was created for individuals who carry their stories with them and still choose to move forward.`, `A wider space for customers who choose to connect with other members and the @TENACIOUS team.`, `An unmistakable @TENACIOUS presence.`, `At @TENACIOUS, we appreciate imagery that allows the viewer to discover something beyond the immediate subject.`

### de

- unchanged: `+233...`, `-$0.00`, `10 — $72.00`, `12 — $74.00`, `14 — $74.00`
- numericDifferences: `0 / 2,000`, `11 oz — $34.00`, `15 oz — $36.00`, `15″ — $60.00`, `Black — $76.00`

## Local workflow

Run `npm run audit:locales` to regenerate this report. The command reads only local JSON files, makes no network requests, and does not change catalog values. Add another language to the selector only after its complete locale catalog exists, matches the English source keys, and has been reviewed. Run the audit and full test suite before requesting production release approval.
