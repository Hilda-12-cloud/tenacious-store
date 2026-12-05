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
  { code: "fr", direction: "ltr", label: "Langue" },
  { code: "es", direction: "ltr", label: "Idioma" },
  { code: "de", direction: "ltr", label: "Sprache" },
  { code: "pt", direction: "ltr", label: "Idioma" },
  { code: "tw", direction: "ltr", label: "Kasa" },
  { code: "ar", direction: "rtl", label: "اللغة" },
  { code: "en", direction: "ltr", label: "Language" }
];

const translations = {
  fr: { "Choose language": "Choisir la langue" },
  es: { "Choose language": "Elegir idioma" },
  de: { "Choose language": "Sprache auswählen" },
  pt: { "Choose language": "Escolher idioma" },
  tw: { "Choose language": "Paw kasa" },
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
      direction: await page.locator("html").getAttribute("dir"),
      bodyDirection: await page.locator("body").evaluate(element => getComputedStyle(element).direction)
    })).toEqual({
      label: language.label,
      ariaLabel: expectedAriaLabel,
      documentLanguage: language.code,
      direction: language.direction,
      bodyDirection: language.direction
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

  for (const code of ["fr", "es", "de", "pt", "tw", "ar"]) {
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

test("language selector exposes the canonical eight-language order", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tenaciousLanguage", "en"));
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#tenacious-language")).toBeVisible();
  await expect(page.locator("#tenacious-language option").evaluateAll(options =>
    options.map(option => option.value)
  )).resolves.toEqual(["en", "fr", "es", "tw", "nl", "pt", "ar", "de"]);
});

test("failed locale load restores the last working language and preference", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tenaciousLanguage", "en"));
  await page.route("**/locales/fr.json", route => route.fulfill({
    status: 503,
    contentType: "application/json",
    body: "{}"
  }));
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.locator("#tenacious-language").selectOption("fr");

  await expect(page.locator("#tenacious-language")).toHaveValue("en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#tenacious-language-status")).toBeVisible();
  expect(await page.evaluate(() => ({
    local: localStorage.getItem("tenaciousLanguage"),
    session: sessionStorage.getItem("tenaciousLanguage")
  }))).toEqual({ local: "en", session: "en" });
});

test("missing Dutch locale blocks selection without changing the working language", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("tenaciousLanguage", "de");
    sessionStorage.setItem("tenaciousLanguage", "de");
  });
  await page.route("**/locales/nl.json", route => route.fulfill({
    status: 404,
    contentType: "application/json",
    body: "{}"
  }));
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#tenacious-language")).toHaveValue("de");
  await expect(page.locator('#tenacious-language option[value="nl"]'))
    .toHaveText("Nederlands (not available)");

  await page.locator("#tenacious-language").selectOption("nl");
  await expect(page.locator("#tenacious-language")).toHaveValue("de");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.locator("#tenacious-language-status")).toBeVisible();
  expect(await page.evaluate(() => ({
    local: localStorage.getItem("tenaciousLanguage"),
    session: sessionStorage.getItem("tenaciousLanguage")
  }))).toEqual({ local: "de", session: "de" });
});

test("mobile navigation stacks links and traps focus while preventing page scroll", async ({ page }) => {
  test.skip(page.viewportSize().width >= 1024, "The opened mobile menu is not part of desktop navigation.");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => localStorage.setItem("tenaciousLanguage", "en"));
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const toggle = page.locator("#menuToggle");
  const menu = page.locator("#mobileMenu");

  await toggle.click();
  await expect(menu).toHaveAttribute("aria-hidden", "false");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#closeMenu")).toBeFocused();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

  const positions = await page.locator(".mobile-menu .mobile-link:not([hidden])").evaluateAll(links =>
    links.map(link => {
      const rect = link.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, display: getComputedStyle(link).display };
    })
  );
  expect(positions.length).toBeGreaterThanOrEqual(8);
  for (let index = 1; index < positions.length; index += 1) {
    expect(positions[index].top).toBeGreaterThanOrEqual(positions[index - 1].bottom);
    expect(positions[index].display).toBe("block");
  }
  const menuOverflow = await menu.evaluate(element => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight
  }));
  expect(menuOverflow.scrollHeight).toBeGreaterThan(menuOverflow.clientHeight);
  await menu.evaluate(element => { element.scrollTop = element.scrollHeight; });
  expect(await menu.evaluate(element => element.scrollTop)).toBeGreaterThan(0);

  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-hidden", "true");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");

  await page.locator("#tenacious-language").selectOption("ar");
  await toggle.click();
  await expect(menu).toHaveCSS("direction", "rtl");
  await expect(page.locator("#closeMenu")).toBeVisible();
  await page.locator(".mobile-menu .mobile-link").first().click();
  await expect(menu).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");

  await toggle.click();
  await menu.click({ position: { x: 8, y: 8 } });
  await expect(menu).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
});

test("desktop navigation stays visible and the mobile overlay stays closed", async ({ page }) => {
  test.skip(page.viewportSize().width < 1024, "Desktop navigation is not shown at mobile widths.");
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".navbar")).toBeVisible();
  await expect(page.locator("#menuToggle")).toBeHidden();
  await expect(page.locator("#mobileMenu")).not.toHaveClass(/active/);
});

test("native confirmation and prompt dialogs use translated text", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tenaciousLanguage", "en"));
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const selector = page.locator("#tenacious-language");
  await expect(selector).toBeVisible();
  await selector.selectOption("es");
  await expect.poll(() => page.evaluate(() => window.t(
    "Block this member? Blocking prevents further contact."
  ))).toBe("¿Bloquear a este miembro? El bloqueo impedirá que vuelva a ponerse en contacto contigo.");

  const dialogs = [];
  page.on("dialog", async dialog => {
    dialogs.push({
      type: dialog.type(),
      message: dialog.message(),
      defaultValue: dialog.defaultValue()
    });
    await dialog.accept(dialog.type() === "prompt" ? dialog.defaultValue() : undefined);
  });

  expect(await page.evaluate(() => window.confirm(
    "Block this member? Blocking prevents further contact."
  ))).toBe(true);
  expect(await page.evaluate(() => window.prompt(
    "Additional details (optional):",
    "prefilled"
  ))).toBe("prefilled");
  expect(dialogs).toEqual([
    {
      type: "confirm",
      message: "¿Bloquear a este miembro? El bloqueo impedirá que vuelva a ponerse en contacto contigo.",
      defaultValue: ""
    },
    {
      type: "prompt",
      message: "Detalles adicionales (opcional):",
      defaultValue: "prefilled"
    }
  ]);
});

test("Arabic RTL preserves form direction and brand orientation", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tenaciousLanguage", "en"));
  await page.goto("/messages.html", { waitUntil: "domcontentloaded" });
  const selector = page.locator("#tenacious-language");
  await expect(selector).toBeVisible();
  await selector.selectOption("ar");

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const layout = await page.evaluate(() => ({
    bodyDirection: getComputedStyle(document.body).direction,
    bodyAlignment: getComputedStyle(document.body).textAlign,
    textAreaDirection: getComputedStyle(document.querySelector("#message-body")).direction,
    textAreaAlignment: getComputedStyle(document.querySelector("#message-body")).textAlign,
    brandDirection: getComputedStyle(document.querySelector(".brand")).direction,
    brandTransform: getComputedStyle(document.querySelector(".brand")).transform
  }));
  expect(layout).toEqual({
    bodyDirection: "rtl",
    bodyAlignment: "start",
    textAreaDirection: "rtl",
    textAreaAlignment: "start",
    brandDirection: "ltr",
    brandTransform: "none"
  });

  await page.goto("/account.html", { waitUntil: "domcontentloaded" });
  await page.locator("#tenacious-language").selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(await page.locator("#email").evaluate(element => ({
    direction: getComputedStyle(element).direction,
    alignment: getComputedStyle(element).textAlign
  }))).toEqual({ direction: "ltr", alignment: "start" });
});
