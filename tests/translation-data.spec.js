const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { test, expect } = require("@playwright/test");

async function enterStorefront(page) {
  const entrance = page.locator("#maison-entry");
  if (await entrance.count()) {
    const door = entrance.locator(".maison-entry__door-link");
    if (await door.isVisible()) await door.click();
  }
}

const localeCodes = ["en", "fr", "es", "de", "pt", "ar"];
const releaseLocaleCodes = ["fr", "es", "de", "pt", "ar"];
const maisonProductTitles = [
  "The Altitude — Fleece Gilet",
  "The Aurelian — Recycled Hoodie",
  "The Chromatique — Oversized Tee",
  "The Continuance — Fleece Trouser",
  "The Folio — Protective Sleeve",
  "The Forme — Sculpted Crop",
  "The Héritage — Organic Sweatshirt",
  "The Insignia — Cotton Cap",
  "The Meridian — Circular Desk Mat",
  "The Nocturne — Lounge Short",
  "The Néréide — High-Waist Bikini",
  "The Passage — Travel Vessel",
  "The Petit Atelier — Fleece Hoodie",
  "The Petite Form — Cotton Tee",
  "The Ruelle — Ribbed Beanie",
  "The Selene — Women's Swim Layer",
  "The Serein — Embroidered Throw",
  "The Stillpoint — Ceramic Cup",
  "The Tidal — Men's Swim Layer",
  "The Veil — Convertible Gaiter",
  "The Vesper — Signature Carryall",
  "The Étoile — Signature Case"
];
const localeDirectory = path.join(__dirname, "..", "locales");
const brandNames = new Set([
  "Maison",
  "Maison Tenacious",
  "Maison Living",
  "Maison Kids",
  "Maison Swim",
  "Tenacious Circle",
  "Resilient by Choice",
  "Resilient by Choice.",
  "RESILIENT BY CHOICE",
  "RESILIENT BY CHOICE.",
  "@TENACIOUS | Resilient by Choice",
  "@TENACIOUS · RESILIENT BY CHOICE",
  "@TENACIOUS — RESILIENT BY CHOICE.",
  "Messages | @TENACIOUS",
  "Tenacious Circle | @TENACIOUS",
  "BUILT TO ENDURE",
  "BUILT TO",
  "ENDURE.",
  "+233...",
  "-$0.00",
  "/ 2,000",
  "0 / 2,000",
  "10 — $72.00",
  "Burro",
  "Black",
  "Burgundy",
  "Cranberry",
  "Charcoal Melange",
  "GOLD, POWER & THE ART OF CONTRAST",
  "Heather",
  "Kelly",
  "Khaki",
  "Navy",
  "Pebble Blue",
  "Pistachio",
  "Pink",
  "Raspberry",
  "Royal",
  "Sherbet Rainbow",
  "Spruce",
  "Stone",
  "Camo",
  "Australia",
  "Belgium",
  "Canada",
  "Denmark",
  "France",
  "Germany",
  "Ghana",
  "Ireland",
  "Italy",
  "Japan",
  "Netherlands",
  "New Zealand",
  "Nigeria",
  "Norway",
  "Portugal",
  "South Africa",
  "Spain",
  "Sweden",
  "Switzerland",
  "United Kingdom",
  "United States",
  "United Arab Emirates",
  "USD",
  "GHS",
  "GBP",
  "EUR",
  "TOTAL",
  "↑",
  "∞",
  "◈",
  "☰",
  "🌍",
  "Facebook",
  "Instagram",
  "Pinterest",
  "TikTok",
  "Snap Case for iPhone",
  ...maisonProductTitles,
  ...maisonProductTitles.map(title => `${title} | Maison Tenacious`)
]);

function readLocale(code) {
  const file = path.join(localeDirectory, `${code}.json`);
  const contents = fs.readFileSync(file, "utf8");
  const keys = Array.from(contents.matchAll(/^\s*"((?:[^"\\]|\\.)+)"\s*:/gm), match =>
    JSON.parse(`"${match[1]}"`)
  );
  expect(new Set(keys).size, `${code}.json contains duplicate keys`).toBe(keys.length);
  return JSON.parse(contents);
}

function placeholders(value) {
  return Array.from(value.matchAll(/\{([^}]+)\}/g), match => match[1]).sort();
}

test("indexed locale catalogs have matching keys and placeholders", () => {
  const source = readLocale("en");
  const sourceKeys = Object.keys(source).sort();

  expect(sourceKeys.length).toBeGreaterThan(0);
  for (const key of sourceKeys) {
    expect(source[key], `English source key ${key}`).toBe(key);
  }

  for (const code of releaseLocaleCodes) {
    const locale = readLocale(code);
    expect(Object.keys(locale).sort(), `${code}.json key coverage`).toEqual(sourceKeys);
    for (const key of sourceKeys) {
      expect(typeof locale[key], `${code}.${key} must be a string`).toBe("string");
      expect(locale[key].trim(), `${code}.${key} must not be empty`).not.toBe("");
      expect(placeholders(locale[key]), `${code}.${key} placeholders`).toEqual(placeholders(key));
      if (!brandNames.has(key) &&
          !/^-?\$[\d,.]+$/.test(key) &&
          !/^(?:XXS|XS|S|M|L|XL|\d+XL|\d+XS|\d+T)\s—\s[$€£₵][\d,.]+$/.test(key) &&
          !/^\d+T$/.test(key) &&
          !/^\d+(?:\.\d+)?\s*oz$/i.test(key) &&
          !/^\d+\s—\s[$€£₵][\d,.]+$/.test(key) &&
          !/^(?:USD|GHS|GBP|EUR)\s—\s[A-Za-z ]+$/.test(key) &&
          !/^\d+\s\/\s[\d,.]+$/.test(key) &&
          !/^iPhone \d{1,2}(?: [A-Za-z0-9]+)* — [$€£₵][\d,.]+$/i.test(key) &&
          !/^Snap Case iPhone \d{1,2}(?: [A-Za-z0-9]+)*$/i.test(key) &&
          !/\bUPF\s*50\+/i.test(key) &&
          !/^[^@\s]+@[^\s]+$/.test(key) &&
          !/\b(?:Burro|Heather|Kelly|Royal|Navy|Raspberry|Red|Pink|Burgundy|Cranberry|Charcoal|Spruce|Pebble|Khaki|Pistachio|Burnt Orange)\b.*\b(?:Hoodie|Beanie|Dad Hat|T-Shirt|Sweatshirt|Vest)\b/i.test(key)) {
        expect(locale[key], `${code}.${key} must be translated`).not.toBe(key);
      }
    }
  }
});

test("Maison product titles remain unchanged across supported languages", () => {
  for (const code of releaseLocaleCodes) {
    const locale = readLocale(code);
    for (const title of maisonProductTitles) {
      expect(locale[title], `${code} preserves Maison product name ${title}`).toBe(title);
      const documentTitle = `${title} | Maison Tenacious`;
      expect(locale[documentTitle], `${code} preserves document title ${documentTitle}`).toBe(documentTitle);
    }
  }
});

test("existing locale catalogs preserve official brand wording and contain no masked brand tokens", () => {
  const source = readLocale("en");
  const officialPhrases = [
    "Maison Tenacious",
    "@TENACIOUS",
    "Resilient by Choice",
    "Resilient by Choice."
  ];

  for (const code of ["fr", "es", "tw", "pt", "ar", "de"]) {
    const locale = readLocale(code);
    for (const phrase of officialPhrases) {
      if (Object.prototype.hasOwnProperty.call(source, phrase)) {
        expect(locale[phrase], `${code}.${phrase} is official brand wording`).toBe(phrase);
      }
    }
    for (const [key, value] of Object.entries(locale)) {
      expect(value, `${code}.${key} contains a masked brand token`).not.toMatch(/\bBRAND\d+\b/);
    }
  }
});

test("deferred Twi catalog preserves existing translations while release additions remain deferred", () => {
  const source = readLocale("en");
  const twi = readLocale("tw");
  const deferredProductTitles = maisonProductTitles;
  const deferredKeys = [
    "Maison services",
    ...deferredProductTitles.flatMap(title => [title, `${title} | Maison Tenacious`])
  ];
  const missingKeys = Object.keys(source).filter(key => !Object.prototype.hasOwnProperty.call(twi, key));
  const audit = JSON.parse(execFileSync(
    "python3",
    [path.join(__dirname, "translation-coverage.py")],
    { encoding: "utf8" }
  ));
  const coverage = audit.catalogCoverage.tw;

  expect(missingKeys.sort()).toEqual(deferredKeys.sort());
  expect(coverage, [
    `Twi catalogue preservation for ${coverage.sourceKeyCount} English keys:`,
    `missing keys: ${coverage.missingKeyExamples.join(", ")}`,
    `untranslated keys: ${coverage.untranslatedKeyExamples.join(", ")}`
  ].join("\n")).toMatchObject({
    sourceKeyCount: Object.keys(source).length,
    localeKeyCount: Object.keys(source).length - deferredKeys.length,
    missingKeyCount: deferredKeys.length,
    extraKeyCount: 0,
    emptyValueCount: 0,
    placeholderMismatchCount: 0,
    htmlTagMismatchCount: 0,
    formattingTokenMismatchCount: 0,
    numericMismatchCount: 0,
    measurementSymbolMismatchCount: 0,
    currencyMismatchCount: 0,
    untranslatedKeyCount: 0
  });
  // All pre-existing Twi entries remain intact. Only the new release titles and service label are deferred.
  // Twi remains stored for future review and is not a currently supported live locale.
});

test("customer-facing static copy is indexed for translation", () => {
  const audit = JSON.parse(execFileSync(
    "python3",
    [path.join(__dirname, "translation-coverage.py")],
    { encoding: "utf8" }
  ));
  const examples = audit.missingStrings
    .map(example => `${example.pages[0]?.page}: ${example.text}`)
    .join("\n");

  expect(audit.unindexedDistinctCount, [
    `Scanned ${audit.occurrenceCount} customer-facing strings across ${audit.pageCount} pages.`,
    `${audit.unindexedDistinctCount} distinct strings (${audit.unindexedOccurrenceCount} occurrences) are not indexed.`,
    examples
  ].join("\n")).toBe(0);
});

test("public support links and customer email forms use the approved address", async ({ page }) => {
  const supportEmail = "support@maisontenacious.com";

  for (const pagePath of [
    "index.html",
    "contact.html",
    "shipping-policy.html",
    "return-policy.html"
  ]) {
    await page.goto(`/${pagePath}`);
    const contactLinks = page.locator('a[href^="mailto:"]');
    const contactLinkCount = await contactLinks.count();
    expect(contactLinkCount, `${pagePath} must expose email support`).toBeGreaterThan(0);
    for (let index = 0; index < contactLinkCount; index += 1) {
      await expect(contactLinks.nth(index)).toHaveAttribute(
        "href",
        new RegExp(`^mailto:${supportEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:[?#]|$)`)
      );
    }
  }

  for (const pagePath of ["account.html", "pay.html"]) {
    await page.goto(`/${pagePath}`);
    const emailInputs = page.locator('input[type="email"]');
    await expect(emailInputs).toHaveCount(1);
    await expect(emailInputs).toHaveAttribute("placeholder", "Email address");
    await expect(emailInputs).toHaveAttribute("required", "");
  }

  for (const code of localeCodes) {
    const locale = readLocale(code);
    const addresses = JSON.stringify(locale).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
    expect(new Set(addresses), `${code}.json public email addresses`).toEqual(new Set([supportEmail]));
  }
});

test("contact experience is translated in all languages and keeps Arabic RTL", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  await expect(page.locator('a[href="contact.html"]')).toHaveCount(1);

  await page.goto("/contact.html", { waitUntil: "domcontentloaded" });
  const selector = page.locator("#tenacious-language");
  await expect(selector).toBeVisible();

  for (const code of localeCodes) {
    const locale = readLocale(code);
    await selector.selectOption(code);
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      code === "ar" ? "rtl" : "ltr"
    );
    await expect(page.locator(".contact-eyebrow")).toHaveText(
      locale["PRIVATE, PERSONALIZED ASSISTANCE"]
    );
    await expect(page.locator(".contact-copy p").nth(0)).toHaveText(
      locale["At @TENACIOUS, we believe exceptional service deserves thoughtful attention."]
    );
    await expect(page.locator(".contact-copy p").nth(1)).toHaveText(
      locale["For product enquiries, order assistance, shipping questions and other customer support matters, please contact our dedicated support address."]
    );
    await expect(page.locator(".contact-copy p").nth(2)).toHaveText(
      locale["Our communication is handled exclusively through email, allowing us to provide considered, documented and attentive assistance."]
    );
    await expect(page.locator(".contact-email")).toHaveText(
      locale["Email the support team"]
    );
    await expect(page.locator(".contact-email")).toHaveAttribute(
      "href",
      "mailto:support@maisontenacious.com"
    );
    await expect(page.locator(".email-address")).toHaveText(
      "support@maisontenacious.com"
    );
  }
});

test("customer pages expose no direct-contact links and bulk orders use official email", async ({ page }) => {
  const prohibitedContactLinks =
    'a[href^="tel:"], a[href*="wa.me"], a[href*="whatsapp"], a[href*="telegram"], a[href^="sms:"]';
  for (const pagePath of [
    "index.html",
    "contact.html",
    "cart.html",
    "checkout.html",
    "shipping-policy.html",
    "return-policy.html",
    "iphone-snap-case.html"
  ]) {
    await page.goto(`/${pagePath}`, { waitUntil: "domcontentloaded" });
    await expect(page.locator(prohibitedContactLinks), pagePath).toHaveCount(0);
    await expect(page.getByText(/WhatsApp/i), pagePath).toHaveCount(0);
  }

  await page.goto("/checkout.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator('#phone[type="tel"]')).toHaveCount(1);
  await page.goto("/tenacious-circle.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator('#delivery-phone[type="tel"]')).toHaveCount(1);

  await page.addInitScript(() => {
    localStorage.setItem("tenaciousCart", JSON.stringify([
      { id: "bulk-test-item", name: "Bulk test item", quantity: 10, price: 20 }
    ]));
  });
  await page.goto("/cart.html", { waitUntil: "domcontentloaded" });
  const bulkEmailLink = page.locator("#bulk-email-button");
  await expect(bulkEmailLink).toBeVisible();
  const bulkEmailHref = await bulkEmailLink.getAttribute("href");
  expect(bulkEmailHref).toMatch(/^mailto:support@maisontenacious\.com\?/);
  const bulkEmailQuery = new URLSearchParams(bulkEmailHref.split("?")[1]);
  expect(bulkEmailQuery.get("subject")).toBe("Bulk Order Enquiry");
  expect(bulkEmailQuery.get("body")).toContain("Bulk test item × 10");

  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  await page.locator("#cartToggle").click();
  const homepageBulkEmailLink = page.locator("#bulkEmailButton");
  await expect(homepageBulkEmailLink).toBeVisible();
  const homepageBulkQuery = new URLSearchParams(
    (await homepageBulkEmailLink.getAttribute("href")).split("?")[1]
  );
  expect(homepageBulkQuery.get("body")).toContain("Bulk test item × 10");
});

test("known customer-facing dynamic strings are indexed", () => {
  const audit = JSON.parse(execFileSync(
    "python3",
    [path.join(__dirname, "translation-coverage.py")],
    { encoding: "utf8" }
  ));
  const examples = (audit.dynamicMissingStrings || [])
    .slice(0, 20)
    .map(example => example.text)
    .join("\n");
  expect(audit.dynamicMissingStrings?.length || 0, [
    "Dynamic customer-facing strings are missing locale entries:",
    examples
  ].join("\n")).toBe(0);
});

test("Hilda interface copy has translations in all six currently supported website languages", () => {
  const audit = JSON.parse(execFileSync(
    "python3",
    [path.join(__dirname, "translation-coverage.py")],
    { encoding: "utf8" }
  ));
  for (const code of localeCodes) {
    expect(
      audit.hildaLocaleCoverage[code].missingStrings,
      `${code} Hilda interface translations`
    ).toEqual([]);
  }
});

test("product catalogue copy translates descriptions, specifications, and image alt text", async ({ page }) => {
  await page.goto("/all-over-print-large-tote-bag.html", { waitUntil: "domcontentloaded" });
  const selector = page.locator("#tenacious-language");
  await expect(selector).toBeVisible();
  await selector.selectOption("es");

  await expect(page.locator("h1")).toHaveText("The Vesper — Signature Carryall");
  await expect(page.locator(".description")).toContainText(
    "Un compañero espacioso para el día a día, diseñado para acompañarte. Su estampado integral y amplio espacio para tus esenciales reúnen practicidad y estilo con carácter."
  );
  await expect(page.getByAltText("Vista frontal del bolso tote").first()).toBeVisible();
  await expect(page.getByText("• Peso máximo: 44 lbs (20 kg)")).toBeVisible();
  await expect(page.getByLabel("Seleccionar moneda")).toBeVisible();
});

test("deferred Twi catalogue remains available but is not offered to customers", async ({ page }) => {
  const twi = readLocale("tw");
  expect(Object.keys(twi).length).toBeGreaterThan(0);
  await page.goto("/all-over-print-large-tote-bag.html", { waitUntil: "domcontentloaded" });
  const selector = page.locator("#tenacious-language");
  await expect(selector).toBeVisible();
  await expect(selector.locator('option[value="tw"]')).toHaveCount(0);
  const response = await page.request.get("/locales/tw.json");
  expect(response.status()).toBe(200);
});

test("blanket listing translates product copy without changing its variant price", async ({ page }) => {
  await page.goto("/blanket.html", { waitUntil: "domcontentloaded" });
  const selector = page.locator("#tenacious-language");
  await expect(selector).toBeVisible();
  await selector.selectOption("es");

  await expect(page.locator("h1")).toHaveText("The Serein — Embroidered Throw");
  await expect(page.locator(".description")).toContainText(
    "Disfruta de la calidez y comodidad de esta manta Sherpa premium."
  );
  await expect(page.getByAltText("Parte delantera de la manta Sherpa").first()).toBeVisible();
  const variant = page.locator("option").filter({ hasText: "Talla única — $99.00" });
  await expect(variant).toContainText("Talla única — $99.00");
  await expect(variant).toHaveAttribute("value", "One Size");
  await expect(variant).toHaveAttribute("data-price", "99");
  await expect(page.getByText("• Forro polar 100 % poliéster por una cara")).toBeVisible();
});
