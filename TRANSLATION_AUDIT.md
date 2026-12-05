# Locale translation audit

Generated locally: 2026-12-05

## Summary

- Canonical source: `locales/en.json` (2649 strings).
- Supported selector order: en, fr, es, tw, nl, pt, ar, de.
- Dutch catalog is missing. All 2649 source strings remain untranslated; production release is blocked.
- Structural correction candidates across catalogs: 2903.
- Numeric-token differences are reported for manual inspection because valid locale number formatting can alter separators.
- HTML-entity differences can be valid in prose but must be checked, particularly when source strings contain markup.
- Values differing from the English source are not automatically considered accurate or approved.
- No locale content was sent to an external translation service.
- This script verifies structure and detectable integrity only. It cannot certify grammar, idiom, policy meaning, product accuracy, or AI response quality.

## Catalog results

| Locale | File | Translated values | Missing keys | Unchanged source values | Unreviewed translated values | Human-reviewed values | Duplicate keys | Empty values | Placeholder mismatches | Markup mismatches | Unbalanced markup | Numeric-token differences | HTML-entity differences | Official brand-phrase mismatches | Corrupted brand markers | Unapproved emails |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| en | yes | 0 | 0 | 2649 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| fr | yes | 2600 | 0 | 49 | 2600 | 0 | 0 | 0 | 0 | 0 | 0 | 65 | 0 | 1 | 0 | 0 |
| es | yes | 2554 | 0 | 95 | 2554 | 0 | 0 | 0 | 0 | 0 | 0 | 15 | 13 | 0 | 0 | 0 |
| tw | yes | 2516 | 0 | 133 | 2516 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| nl | no | 0 | 2649 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| pt | yes | 2582 | 0 | 67 | 2582 | 0 | 0 | 0 | 0 | 0 | 0 | 33 | 0 | 1 | 0 | 0 |
| ar | yes | 2601 | 0 | 48 | 2601 | 0 | 0 | 0 | 0 | 0 | 0 | 48 | 10 | 27 | 0 | 0 |
| de | yes | 2580 | 0 | 69 | 2580 | 0 | 0 | 0 | 0 | 0 | 0 | 41 | 0 | 0 | 0 | 0 |

## Human review status

The script considers a value human-reviewed only when `locales/translation-review.json` records a reviewer, review date, and that exact source key under `reviewedKeys`. No machine translation or unreviewed value is treated as approved. Catalogs with no valid review record are reported as unreviewed.

Expected private manifest format:

```json
{
  "nl": {
    "reviewer": "Owner-approved Dutch reviewer",
    "reviewedAt": "YYYY-MM-DD",
    "reviewedKeys": ["English source key"]
  }
}
```

Keep the manifest and translations in the owner-controlled repository. Review each value against the English source before adding its key. Never mark missing, machine-generated, or unchecked values as reviewed.

## Known review limitations

- Twi has not been certified by a fluent Ghanaian Akan reviewer. Unidiomatic phrases and English technical wording still require human correction.
- Structural checks do not replace a line-by-line human audit of French, Spanish, Portuguese, Arabic, or German.
- Exact customer-facing values that remain equal to English are candidates for review, but may be proper names, technical labels, or intentionally shared copy.
- Numeric-token differences require review, not automatic rewriting; prices, specifications, and currency must remain source-accurate.
- Dutch remains a release blocker until the owner provides a complete, privately prepared and human-reviewed catalog.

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

Run `npm run audit:locales` to regenerate this report. The command reads only local JSON files, makes no network requests, and does not change catalog values. Prepare Dutch only from an owner-approved source, then add reviewed keys to the private review manifest. Run the audit and full test suite before requesting production release approval.
