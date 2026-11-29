const { test: base, expect } = require("@playwright/test");

const test = base.extend({
  browserDiagnostics: async ({ page }, use, testInfo) => {
    const diagnostics = {
      consoleErrors: [],
      failedLocaleRequests: [],
      localeResponses: [],
      mutations: []
    };

    page.on("console", message => {
      if (message.type() === "error") diagnostics.consoleErrors.push(message.text());
    });
    page.on("requestfailed", request => {
      if (/\/locales\/[^/]+\.json(?:$|\?)/.test(request.url())) {
        diagnostics.failedLocaleRequests.push({
          url: request.url(),
          error: request.failure()?.errorText
        });
      }
    });
    page.on("response", response => {
      if (/\/locales\/[^/]+\.json(?:$|\?)/.test(response.url())) {
        diagnostics.localeResponses.push({
          url: response.url(),
          status: response.status()
        });
        if (!response.ok()) {
          diagnostics.failedLocaleRequests.push({
            url: response.url(),
            status: response.status()
          });
        }
      }
    });

    await use(diagnostics);
    await testInfo.attach("browser-diagnostics.json", {
      body: Buffer.from(JSON.stringify(diagnostics, null, 2)),
      contentType: "application/json"
    });
    console.log(`Browser diagnostics (${testInfo.project.name}): ${JSON.stringify(diagnostics)}`);
  }
});

const languageSequence = [
  { code: "en", direction: "ltr", label: "Language" },
  { code: "tw", direction: "ltr", label: "Kasa" },
  { code: "fr", direction: "ltr", label: "Langue" },
  { code: "ar", direction: "rtl", label: "اللغة" },
  { code: "en", direction: "ltr", label: "Language" }
];

const translations = {
  tw: { "Choose language": "Paw kasa" },
  fr: { "Choose language": "Choisir la langue" },
  ar: { "Choose language": "اختر اللغة" }
};

test("language switching settles without observer loops or affecting cart/currency", async ({
  page,
  browserDiagnostics: diagnostics
}) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("language-test-fixture-initialized")) {
      localStorage.setItem("tenaciousLanguage", "en");
      localStorage.setItem("tenaciousCurrency", "EUR");
      localStorage.setItem(
        "tenaciousLiveExchangeRates",
        JSON.stringify({
          rates: { USD: 1, GBP: 0.8, EUR: 0.9, GHS: 12 },
          expiresAt: Date.now() + 86400000
        })
      );
      localStorage.setItem(
        "tenaciousCart",
        JSON.stringify([
          { id: "playwright-fixture", name: "Browser test item", quantity: 2, price: 10 }
        ])
      );
      sessionStorage.setItem("language-test-fixture-initialized", "true");
    }

    const NativeMutationObserver = window.MutationObserver;
    window.__languageMutationStats = {
      callbacks: 0,
      records: 0,
      characterData: 0,
      attributes: 0,
      childList: 0
    };
    window.MutationObserver = class extends NativeMutationObserver {
      constructor(callback) {
        super(records => {
          const stats = window.__languageMutationStats;
          stats.callbacks += 1;
          stats.records += records.length;
          for (const record of records) stats[record.type] += 1;
          callback(records);
        });
      }
    };
  });

  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const selector = page.locator("#tenacious-language");
  await expect(selector).toBeVisible();
  await expect(selector).toHaveValue("en");
  await expect(page.locator(".tenacious-language-label")).toHaveText("Language");

  const originalCurrency = await page.evaluate(() => ({
    selected: document.querySelector("#currencySelector").value,
    saved: localStorage.getItem("tenaciousCurrency")
  }));
  const originalCart = await page.evaluate(() => ({
    count: document.querySelector("#cartCount").textContent.trim(),
    saved: localStorage.getItem("tenaciousCart")
  }));
  expect(originalCurrency).toEqual({ selected: "EUR", saved: "EUR" });
  expect(JSON.parse(originalCart.saved)).toHaveLength(1);
  expect(originalCart.count).toBe("2");

  const verifySettled = async language => {
    const expectedAriaLabel = translations[language.code]?.["Choose language"] || "Choose language";
    await expect.poll(async () => ({
      label: await page.locator(".tenacious-language-label").textContent(),
      ariaLabel: await selector.getAttribute("aria-label"),
      documentLanguage: await page.locator("html").getAttribute("lang"),
      direction: await page.locator("html").getAttribute("dir")
    })).toEqual({
      label: language.label,
      ariaLabel: expectedAriaLabel,
      documentLanguage: language.code,
      direction: language.direction
    });

    await page.waitForTimeout(300);
    const settledCounts = await page.evaluate(() => ({ ...window.__languageMutationStats }));
    await page.waitForTimeout(500);
    const laterCounts = await page.evaluate(() => ({ ...window.__languageMutationStats }));
    diagnostics.mutations.push({ language: language.code, settledCounts, laterCounts });
    expect(laterCounts, `${language.code} kept mutating after translation settled`).toEqual(settledCounts);

    await expect(page.locator("#currencySelector")).toHaveValue(originalCurrency.selected);
    await expect(page.locator("#cartCount")).toHaveText(originalCart.count);
    expect(await page.evaluate(() => localStorage.getItem("tenaciousCurrency"))).toBe(originalCurrency.saved);
    expect(await page.evaluate(() => localStorage.getItem("tenaciousCart"))).toBe(originalCart.saved);
  };

  await verifySettled(languageSequence[0]);
  for (const language of languageSequence.slice(1)) {
    await selector.selectOption(language.code);
    await verifySettled(language);
  }

  for (const code of ["tw", "fr", "ar"]) {
    expect(
      diagnostics.localeResponses.filter(entry => entry.url.includes(`/locales/${code}.json`))
    ).toEqual([{ url: expect.stringContaining(`/locales/${code}.json`), status: 200 }]);
  }
  expect(diagnostics.failedLocaleRequests).toEqual([]);
  expect(diagnostics.consoleErrors, "browser console errors").toEqual([]);

  await selector.selectOption("tw");
  await verifySettled({ code: "tw", direction: "ltr", label: "Kasa" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#tenacious-language")).toHaveValue("tw");
  await expect(page.locator(".tenacious-language-label")).toHaveText("Kasa");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  expect(await page.evaluate(() => localStorage.getItem("tenaciousLanguage"))).toBe("tw");

});
