"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const localeDirectory = path.join(root, "locales");
const reportPath = path.join(root, "TRANSLATION_AUDIT.md");
const localeCodes = ["en", "fr", "es", "tw", "nl", "pt", "ar", "de"];
const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const entityPattern = /&(?:quot|amp|lt|gt|#\d+|#x[0-9a-f]+);/gi;
const officialBrandPhrases = [
  "Maison Tenacious",
  "@TENACIOUS",
  "BUILT TO ENDURE.",
  "Resilient by Choice"
];
const voidElements = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr"
]);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function findDuplicateKeys(contents) {
  const keys = [];
  for (const match of contents.matchAll(/^\s*"((?:[^"\\]|\\.)+)"\s*:/gm)) {
    keys.push(JSON.parse(`"${match[1]}"`));
  }
  const seen = new Set();
  return [...new Set(keys.filter(key => {
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  }))];
}

function placeholderSignature(value) {
  return [...value.matchAll(/\{([^}]+)\}/g)]
    .map(match => match[1])
    .sort()
    .join("\u0000");
}

function markupSignature(value) {
  return [...value.matchAll(/<\/?[A-Za-z][^>]*>/g)]
    .map(match => match[0])
    .join("\u0000");
}

function hasBalancedMarkup(value) {
  const stack = [];
  for (const match of value.matchAll(/<\/?([A-Za-z][\w:-]*)\b[^>]*>/g)) {
    const tag = match[1].toLowerCase();
    const token = match[0];
    if (token.startsWith("</")) {
      if (stack.pop() !== tag) return false;
    } else if (!token.endsWith("/>") && !voidElements.has(tag)) {
      stack.push(tag);
    }
  }
  return stack.length === 0;
}

function numericSignature(value) {
  const fractions = {
    "⅛": ".125", "⅜": ".375", "⅝": ".625", "⅞": ".875",
    "¼": ".25", "½": ".5", "¾": ".75",
    "⅓": ".333", "⅔": ".667",
    "⅕": ".2", "⅖": ".4", "⅗": ".6", "⅘": ".8",
    "⅙": ".167", "⅚": ".833",
    "⅐": ".143", "⅑": ".111", "⅒": ".1"
  };
  const normalized = value
    .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٬,]/g, ",")
    .replace(/[٫]/g, ".")
    .replace(/[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, fraction => fractions[fraction])
    .replace(/²/g, "2")
    .replace(/(\d{1,3})(?:[ \u00a0\u202f](\d{3}))+(?=\D|$)/g, match =>
      match.replace(/[ \u00a0\u202f]/g, "")
    );
  return (normalized.match(/\d+(?:[,.]\d+)*/g) || [])
    .map(number => {
      const lastSeparator = Math.max(number.lastIndexOf(","), number.lastIndexOf("."));
      const parts = number.split(/[,.]/);
      if (number.includes(",") && number.includes(".")) {
        const canonical = number[lastSeparator] === ","
          ? number.replace(/\./g, "").replace(",", ".")
          : number.replace(/,/g, "");
        return String(Number(canonical));
      }
      const isGrouping = parts.length > 1 &&
        parts.slice(1).every(part => part.length === 3);
      const canonical = parts.length === 1
        ? number
        : isGrouping
          ? parts.join("")
          : `${parts.slice(0, -1).join("")}.${parts.at(-1)}`;
      return String(Number(canonical));
    })
    .join("\u0000");
}

function readReviewStatus() {
  const reviewPath = path.join(localeDirectory, "translation-review.json");
  if (!fs.existsSync(reviewPath)) return {};
  const review = readJson(reviewPath);
  if (!review || typeof review !== "object" || Array.isArray(review)) {
    throw new Error("locales/translation-review.json must contain a locale map.");
  }
  return review;
}

function auditLocale(code, source, sourceKeys, reviewStatus) {
  const localePath = path.join(localeDirectory, `${code}.json`);
  if (!fs.existsSync(localePath)) {
    return {
      code,
      exists: false,
      sourceStrings: sourceKeys.length,
      translated: 0,
      missing: sourceKeys.length,
      extra: 0,
      duplicates: 0,
      empty: 0,
      unreviewed: 0,
      humanReviewed: 0,
      placeholderMismatches: 0,
      markupMismatches: 0,
      unbalancedMarkup: 0,
      numericDifferences: 0,
      entityDifferences: 0,
      brandMismatches: 0,
      corruptedBrandMarkers: 0,
      invalidEmails: 0,
      unchanged: 0,
      examples: {}
    };
  }

  const contents = fs.readFileSync(localePath, "utf8");
  const locale = JSON.parse(contents);
  if (!locale || typeof locale !== "object" || Array.isArray(locale)) {
    throw new Error(`${code}.json must contain a JSON object.`);
  }

  const localeKeys = Object.keys(locale);
  const localeKeySet = new Set(localeKeys);
  const sourceKeySet = new Set(sourceKeys);
  const missingKeys = sourceKeys.filter(key => !localeKeySet.has(key));
  const extraKeys = localeKeys.filter(key => !sourceKeySet.has(key));
  const emptyKeys = localeKeys.filter(key =>
    typeof locale[key] !== "string" || !locale[key].trim()
  );
  const duplicates = findDuplicateKeys(contents);
  const placeholderMismatches = [];
  const markupMismatches = [];
  const unbalancedMarkup = [];
  const numericDifferences = [];
  const entityDifferences = [];
  const brandMismatches = [];
  const corruptedBrandMarkers = [];
  const invalidEmails = [];
  const unchanged = [];
  const translatedKeys = [];

  for (const key of sourceKeys) {
    if (!localeKeySet.has(key) || typeof locale[key] !== "string") continue;
    const value = locale[key];
    if (value === key) unchanged.push(key);
    else translatedKeys.push(key);
    if (placeholderSignature(key) !== placeholderSignature(value)) {
      placeholderMismatches.push(key);
    }
    if (markupSignature(key) !== markupSignature(value)) {
      markupMismatches.push(key);
    }
    if (!hasBalancedMarkup(value)) unbalancedMarkup.push(key);
    if (numericSignature(key) !== numericSignature(value)) {
      numericDifferences.push(key);
    }
    const entities = text => (text.match(entityPattern) || []).sort().join("\u0000");
    if (entities(key) !== entities(value)) entityDifferences.push(key);
    if (officialBrandPhrases.some(phrase =>
      key.includes(phrase) && !value.includes(phrase)
    )) {
      brandMismatches.push(key);
    }
    if (/\bBRAND\d+\b/.test(value)) corruptedBrandMarkers.push(key);
    const addresses = value.match(emailPattern) || [];
    if (addresses.some(address =>
      address.toLowerCase() !== "support@maisontenacious.com"
    )) {
      invalidEmails.push(key);
    }
  }

  const review = reviewStatus[code];
  const reviewIsValid = review &&
    typeof review.reviewer === "string" && review.reviewer.trim() &&
    typeof review.reviewedAt === "string" &&
    !Number.isNaN(Date.parse(review.reviewedAt)) &&
    Array.isArray(review.reviewedKeys);
  const reviewedKeys = new Set(
    reviewIsValid
      ? review.reviewedKeys.filter(key =>
        sourceKeySet.has(key) && localeKeySet.has(key) &&
        typeof locale[key] === "string" && locale[key].trim()
      )
      : []
  );
  const humanReviewed = reviewedKeys.size;

  return {
    code,
    exists: true,
    sourceStrings: sourceKeys.length,
    translated: translatedKeys.length,
    missing: missingKeys.length,
    extra: extraKeys.length,
    duplicates: duplicates.length,
    empty: emptyKeys.length,
    unreviewed: translatedKeys.filter(key => !reviewedKeys.has(key)).length,
    humanReviewed,
    placeholderMismatches: placeholderMismatches.length,
    markupMismatches: markupMismatches.length,
    unbalancedMarkup: unbalancedMarkup.length,
    numericDifferences: numericDifferences.length,
    entityDifferences: entityDifferences.length,
    brandMismatches: brandMismatches.length,
    corruptedBrandMarkers: corruptedBrandMarkers.length,
    invalidEmails: invalidEmails.length,
    unchanged: unchanged.length,
    examples: {
      missing: missingKeys.slice(0, 5),
      unchanged: unchanged.slice(0, 5),
      placeholderMismatches: placeholderMismatches.slice(0, 5),
      markupMismatches: markupMismatches.slice(0, 5),
      unbalancedMarkup: unbalancedMarkup.slice(0, 5),
      numericDifferences: numericDifferences.slice(0, 5),
      entityDifferences: entityDifferences.slice(0, 5),
      brandMismatches: brandMismatches.slice(0, 5),
      corruptedBrandMarkers: corruptedBrandMarkers.slice(0, 5),
      invalidEmails: invalidEmails.slice(0, 5)
    }
  };
}

function formatReport(results, generatedAt) {
  const rows = results.map(result => [
    result.code,
    result.exists ? "yes" : "no",
    result.translated,
    result.missing,
    result.unchanged,
    result.unreviewed,
    result.humanReviewed,
    result.duplicates,
    result.empty,
    result.placeholderMismatches,
    result.markupMismatches,
    result.unbalancedMarkup,
    result.numericDifferences,
    result.entityDifferences,
    result.brandMismatches,
    result.corruptedBrandMarkers,
    result.invalidEmails
  ]);
  const headers = [
    "Locale", "File", "Translated values", "Missing keys",
    "Unchanged source values", "Unreviewed translated values", "Human-reviewed values",
    "Duplicate keys", "Empty values", "Placeholder mismatches",
    "Markup mismatches", "Unbalanced markup", "Numeric-token differences",
    "HTML-entity differences", "Official brand-phrase mismatches",
    "Corrupted brand markers", "Unapproved emails"
  ];
  const table = [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map(row => `| ${row.join(" | ")} |`)
  ].join("\n");
  const dutch = results.find(result => result.code === "nl");
  const dutchStatus = dutch.exists
    ? `Dutch source catalog is present: ${dutch.translated} values differ from English; ${dutch.missing} source keys are missing; ${dutch.unreviewed} translated values have no recorded human review.`
    : `Dutch catalog is missing. All ${dutch.sourceStrings} source strings remain untranslated; the selector marks Dutch unavailable and no placeholder catalog is published.`;
  const totalCorrectionCandidates = results.reduce((count, result) =>
    count + result.missing + result.extra + result.duplicates + result.empty +
    result.placeholderMismatches + result.markupMismatches +
    result.unbalancedMarkup + result.numericDifferences +
    result.entityDifferences + result.brandMismatches +
    result.corruptedBrandMarkers + result.invalidEmails,
  0);

  return `# Locale translation audit

Generated locally: ${generatedAt}

## Summary

- Canonical source: \`locales/en.json\` (${results[0].sourceStrings} strings).
- Supported selector order: en, fr, es, tw, nl, pt, ar, de.
- ${dutchStatus}
- Structural correction candidates across catalogs: ${totalCorrectionCandidates}.
- Numeric-token differences are reported for manual inspection because valid locale number formatting can alter separators.
- HTML-entity differences can be valid in prose but must be checked, particularly when source strings contain markup.
- Values differing from the English source are not automatically considered accurate or approved.
- No locale content was sent to an external translation service.
- This script verifies structure and detectable integrity only. It cannot certify grammar, idiom, policy meaning, product accuracy, or AI response quality.

## Catalog results

${table}

## Human review status

The script considers a value human-reviewed only when \`locales/translation-review.json\` records a reviewer, review date, and that exact source key under \`reviewedKeys\`. No machine translation or unreviewed value is treated as approved. Catalogs with no valid review record are reported as unreviewed.

Expected private manifest format:

\`\`\`json
{
  "nl": {
    "reviewer": "Owner-approved Dutch reviewer",
    "reviewedAt": "YYYY-MM-DD",
    "reviewedKeys": ["English source key"]
  }
}
\`\`\`

Keep the manifest and translations in the owner-controlled repository. Review each value against the English source before adding its key. Never mark missing, machine-generated, or unchecked values as reviewed.

## Known review limitations

- Twi has not been certified by a fluent Ghanaian Akan reviewer. Unidiomatic phrases and English technical wording still require human correction.
- Structural checks do not replace a line-by-line human audit of French, Spanish, Portuguese, Arabic, or German.
- Exact customer-facing values that remain equal to English are candidates for review, but may be proper names, technical labels, or intentionally shared copy.
- Numeric-token differences require review, not automatic rewriting; prices, specifications, and currency must remain source-accurate.
- Dutch remains unavailable until the owner provides a complete, privately prepared and human-reviewed catalog.

## Examples requiring inspection

${results.filter(result => result.exists).map(result => {
  const examples = Object.entries(result.examples)
    .filter(([, values]) => values.length)
    .map(([kind, values]) => `- ${kind}: ${values.map(value => `\`${value}\``).join(", ")}`)
    .join("\n");
  return `### ${result.code}\n\n${examples || "No sampled structural examples."}`;
}).join("\n\n")}

## Local workflow

Run \`npm run audit:locales\` to regenerate this report. The command reads only local JSON files, makes no network requests, and does not change catalog values. Prepare Dutch only from an owner-approved source, then add reviewed keys to the private review manifest. Run the audit and full test suite before requesting production release approval.
`;
}

function main() {
  const sourcePath = path.join(localeDirectory, "en.json");
  const source = readJson(sourcePath);
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new Error("locales/en.json must contain a JSON object.");
  }
  const sourceKeys = Object.keys(source);
  const reviewStatus = readReviewStatus();
  const results = localeCodes.map(code =>
    code === "en"
      ? {
        code,
        exists: true,
        sourceStrings: sourceKeys.length,
        translated: 0,
        missing: 0,
        extra: 0,
        duplicates: findDuplicateKeys(fs.readFileSync(sourcePath, "utf8")).length,
        empty: Object.values(source).filter(value =>
          typeof value !== "string" || !value.trim()
        ).length,
        unreviewed: 0,
        humanReviewed: 0,
        placeholderMismatches: 0,
        markupMismatches: 0,
        unbalancedMarkup: 0,
        numericDifferences: 0,
        entityDifferences: 0,
        brandMismatches: 0,
        corruptedBrandMarkers: 0,
        invalidEmails: 0,
        unchanged: sourceKeys.length,
        examples: {}
      }
      : auditLocale(code, source, sourceKeys, reviewStatus)
  );
  const report = formatReport(
    results,
    new Date().toISOString().slice(0, 10)
  );

  if (process.argv.includes("--write")) {
    fs.writeFileSync(reportPath, report);
    console.log(`Wrote local report: ${path.relative(root, reportPath)}`);
  } else {
    process.stdout.write(report);
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
