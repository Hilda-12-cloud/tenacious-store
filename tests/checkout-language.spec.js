const { test, expect } = require("@playwright/test");

const PAYMENT_API = "https://tenacious-payments.hildaocran3.workers.dev";
const quoteMessage =
  "Standard shipping quote received. Review the total, then confirm to pay.";

async function fillCheckoutForm(page) {
  await page.locator("#name").fill("Test Customer");
  await page.locator("#email").fill("customer@example.com");
  await page.locator("#phone").fill("+233201234567");
  await page.locator("#country").selectOption("GH");
  await page.locator("#address").fill("123 Test Street");
  await page.locator("#city").fill("Accra");
  await page.locator("#state").fill("Greater Accra");
  await page.locator("#postcode").fill("00233");
}

test("checkout preserves each available language through quote and payment return", async ({ page }) => {
  const quoteRequests = [];
  const initializeRequests = [];
  const providerRequests = [];

  await page.addInitScript(() => {
    if (!localStorage.getItem("checkout-language-fixture")) {
      localStorage.setItem("checkout-language-fixture", "true");
      localStorage.setItem("tenaciousCurrency", "GHS");
      localStorage.setItem("tenaciousLiveExchangeRates", JSON.stringify({
        rates: { USD: 1, GBP: 0.8, EUR: 0.9, GHS: 12.5 },
        expiresAt: Date.now() + 86400000
      }));
      localStorage.setItem("tenaciousCart", JSON.stringify([
        { id: "test-product", name: "Test product", size: "M", color: "Black", quantity: 1, price: 999 }
      ]));
    }
  });

  await page.route(`${PAYMENT_API}/**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/quote") {
      const requestBody = request.postDataJSON();
      quoteRequests.push(requestBody);
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          quote_id: `saved_quote_${String(quoteRequests.length).padStart(8, "0")}`,
          quote: {
            total_minor: 12345,
            subtotal_minor: 10000,
            shipping_minor: 2345,
            discount_minor: 0,
            bulk_discount_minor: 0,
            code_discount_minor: 0,
            usd_ghs_rate: 12.5,
            shipping_method: "Standard"
          }
        })
      });
      return;
    }

    if (url.pathname === "/initialize") {
      const body = request.postDataJSON();
      initializeRequests.push(body);
      const paymentNumber = initializeRequests.length;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          order_ref: `ORDER-${paymentNumber}`,
          data: {
            authorization_url:
              `https://checkout.paystack.com/authorize?reference=return-${paymentNumber}`
          }
        })
      });
      return;
    }

    if (url.pathname.startsWith("/verify/")) {
      const reference = decodeURIComponent(url.pathname.split("/").pop());
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            status: "success",
            metadata: { order_ref: `ORDER-${reference.split("-").pop()}` }
          }
        })
      });
      return;
    }

    throw new Error(`Unexpected payment API request: ${request.url()}`);
  });

  await page.route("https://checkout.paystack.com/**", async route => {
    const providerUrl = new URL(route.request().url());
    providerRequests.push(providerUrl);
    const reference = providerUrl.searchParams.get("reference");
    await route.fulfill({
      status: 302,
      headers: {
        location: `http://127.0.0.1:4173/checkout.html?reference=${encodeURIComponent(reference)}`
      }
    });
  });

  await page.goto("/checkout.html", { waitUntil: "domcontentloaded" });
  const languageSelector = page.locator("#tenacious-language");
  const languages = ["en", "fr", "es", "pt", "ar", "de"];
  const translatedLanguageLabels = {
    en: "Language",
    fr: "Langue",
    es: "Idioma",
    de: "Sprache",
    pt: "Idioma",
    ar: "اللغة"
  };

  for (const [index, code] of languages.entries()) {
    if (index > 0) {
      await page.evaluate(() => {
        localStorage.setItem("tenaciousCart", JSON.stringify([
          { id: "test-product", name: "Test product", size: "M", color: "Black", quantity: 1, price: 999 }
        ]));
      });
    }

    await languageSelector.selectOption(code);
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(languageSelector).toHaveValue(code);
    await expect(page.locator("html")).toHaveAttribute("dir", code === "ar" ? "rtl" : "ltr");
    expect(await page.evaluate(() => ({
      local: localStorage.getItem("tenaciousLanguage"),
      session: sessionStorage.getItem("tenaciousLanguage")
    }))).toEqual({ local: code, session: code });

    await fillCheckoutForm(page);
    await page.locator("#pay-button").click();
    const translatedQuoteMessage = await page.evaluate(message => window.t(message), quoteMessage);
    await expect(page.locator("#checkout-notice")).toHaveText(translatedQuoteMessage);
    await expect(page.locator("#quote-total-ghs")).toHaveText("GHS 123.45");
    const translatedPayButton = await page.evaluate(() => window.t("Confirm & Pay GHS 123.45"));
    await expect(page.locator("#pay-button")).toHaveText(translatedPayButton);

    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded" }),
      page.locator("#pay-button").click()
    ]);
    await expect(page.locator(".tenacious-language-label"))
      .toHaveText(translatedLanguageLabels[code]);
    const expectedConfirmation = await page.evaluate(number => window.t(
      "Thank you for choosing @Tenacious. Your payment is confirmed. Order reference: {reference}. Your order is being prepared for fulfilment.",
      { reference: `ORDER-${number}` }
    ), index + 1);
    await expect(page.locator("#checkout-notice")).toHaveText(expectedConfirmation);
    expect(await page.evaluate(() => ({
      language: sessionStorage.getItem("tenaciousLanguage"),
      checkoutLanguage: sessionStorage.getItem("tenaciousCheckoutLanguage")
    }))).toEqual({ language: code, checkoutLanguage: code });
    await expect(languageSelector).toHaveValue(code);
    await expect(page.locator("html")).toHaveAttribute("dir", code === "ar" ? "rtl" : "ltr");
  }

  expect(quoteRequests).toHaveLength(languages.length);
  expect(quoteRequests.every(request => request.items.length === 1)).toBe(true);
  expect(initializeRequests).toHaveLength(languages.length);
  for (const [index, request] of initializeRequests.entries()) {
    expect(request).toMatchObject({
      quote_id: `saved_quote_${String(index + 1).padStart(8, "0")}`,
      shipping_confirmed: true
    });
    expect(request).not.toHaveProperty("language");
    expect(request).not.toHaveProperty("amount");
  }
  expect(providerRequests).toHaveLength(languages.length);
  expect(providerRequests.every(url => !url.searchParams.has("language"))).toBe(true);
});

test("checkout falls back to session language and translates quote and return errors", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("checkout-error-fixture")) {
      sessionStorage.setItem("checkout-error-fixture", "true");
      localStorage.setItem("tenaciousLanguage", "unsupported");
      localStorage.setItem("tenaciousCurrency", "GHS");
      localStorage.setItem("tenaciousLiveExchangeRates", JSON.stringify({
        rates: { USD: 1, GBP: 0.8, EUR: 0.9, GHS: 12.5 },
        expiresAt: Date.now() + 86400000
      }));
      localStorage.setItem("tenaciousCart", JSON.stringify([
        { id: "test-product", name: "Test product", quantity: 1, price: 999 }
      ]));
      sessionStorage.setItem("tenaciousLanguage", "ar");
    }
  });

  await page.route(`${PAYMENT_API}/quote`, route => route.fulfill({
    status: 400,
    contentType: "application/json",
    body: JSON.stringify({
      error: "This shipping quote has expired. Please request a fresh quote."
    })
  }));
  await page.route(`${PAYMENT_API}/verify/**`, route => route.fulfill({
    status: 400,
    contentType: "application/json",
    body: JSON.stringify({ status: "failed" })
  }));

  await page.goto("/checkout.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#tenacious-language")).toHaveValue("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

  await page.locator("#tenacious-language").selectOption("fr");
  await fillCheckoutForm(page);
  await page.locator("#pay-button").click();
  await expect(page.locator("#checkout-notice")).toHaveText(
    "Ce devis de livraison a expiré. Veuillez en demander un nouveau."
  );

  await page.locator("#tenacious-language").selectOption("es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.evaluate(() => sessionStorage.setItem("tenaciousCheckoutEmail", "customer@example.com"));
  await page.goto("/checkout.html?reference=failed-return", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#checkout-notice")).toHaveText(
    "Aún no hemos podido confirmar el pago. No vuelvas a pagar hasta comprobar la transacción de Paystack o contactar con support@maisontenacious.com."
  );
  await expect(page.locator("#tenacious-language")).toHaveValue("es");
});

test("checkout restores a valid local language before the session fallback", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("tenaciousLanguage", "de");
    sessionStorage.setItem("tenaciousLanguage", "ar");
  });

  await page.goto("/checkout.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#tenacious-language")).toHaveValue("de");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});
