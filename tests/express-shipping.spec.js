const { test, expect } = require("@playwright/test");

const PAYMENT_API = "https://tenacious-payments.hildaocran3.workers.dev";

async function prepareCheckout(page) {
  await page.addInitScript(() => {
    localStorage.setItem("tenaciousCurrency", "GHS");
    localStorage.setItem("tenaciousLiveExchangeRates", JSON.stringify({
      rates: { USD: 1, GBP: 0.8, EUR: 0.9, GHS: 12.5 },
      expiresAt: Date.now() + 86400000
    }));
    localStorage.setItem("tenaciousCart", JSON.stringify([
      { id: "test-product", name: "Test product", size: "M", color: "Black", quantity: 1, price: 999 }
    ]));
  });
  await page.route(`${PAYMENT_API}/quote`, async route => {
    const request = route.request().postDataJSON();
    const method = String(request.shipping_method || "STANDARD").toUpperCase();
    const express = method === "EXPRESS";
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        quote_id: express ? "saved_quote_express_0001" : "saved_quote_standard_001",
        quote: {
          total_minor: express ? 15000 : 12345,
          subtotal_minor: 10000,
          shipping_minor: express ? 5000 : 2345,
          discount_minor: 0,
          bulk_discount_minor: 0,
          code_discount_minor: 0,
          usd_ghs_rate: 12.5,
          shipping_method: method,
          shipping_options: [
            { method: "STANDARD", shipping_minor: 2345 },
            { method: "EXPRESS", shipping_minor: 5000 }
          ],
          quote_expires_at: new Date(Date.now() + 300000).toISOString()
        }
      })
    });
  });
  await page.goto("/checkout.html", { waitUntil: "domcontentloaded" });
  await page.locator("#name").fill("Test Customer");
  await page.locator("#email").fill("customer@example.com");
  await page.locator("#phone").fill("+233201234567");
  await page.locator("#country").selectOption("GH");
  await page.locator("#address").fill("123 Test Street");
  await page.locator("#city").fill("Accra");
  await page.locator("#state").fill("Greater Accra");
  await page.locator("#postcode").fill("00233");
}

test("Standard is preselected and Express is an optional, re-quoted upgrade", async ({ page }) => {
  const requests = [];
  await page.route(`${PAYMENT_API}/quote`, async route => {
    const request = route.request().postDataJSON();
    requests.push(request);
    const express = String(request.shipping_method || "STANDARD").toUpperCase() === "EXPRESS";
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        quote_id: express ? "saved_quote_express_0001" : "saved_quote_standard_001",
        quote: {
          total_minor: express ? 15000 : 12345,
          subtotal_minor: 10000,
          shipping_minor: express ? 5000 : 2345,
          discount_minor: 0,
          bulk_discount_minor: 0,
          code_discount_minor: 0,
          usd_ghs_rate: 12.5,
          shipping_method: express ? "EXPRESS" : "STANDARD",
          shipping_options: [
            { method: "STANDARD", shipping_minor: 2345 },
            { method: "EXPRESS", shipping_minor: 5000 }
          ],
          quote_expires_at: new Date(Date.now() + 300000).toISOString()
        }
      })
    });
  });
  await prepareCheckout(page);
  await page.locator("#pay-button").click();
  const standard = page.locator('input[name="shipping-method"][value="STANDARD"]');
  const express = page.locator('input[name="shipping-method"][value="EXPRESS"]');
  await expect(standard).toBeChecked();
  await expect(express).toBeVisible();
  await expect(page.locator("#quote-total-ghs")).toHaveText("GHS 123.45");
  await express.check();
  await expect(express).toBeChecked();
  await expect(page.locator("#quote-method")).toHaveText("Express");
  await expect(page.locator("#quote-total-ghs")).toHaveText("GHS 150.00");
  expect(requests).toHaveLength(2);
  expect(requests[0].shipping_method).toBe("STANDARD");
  expect(requests[1].shipping_method).toBe("EXPRESS");
});

test("Express is not shown when the server returns only a valid Standard rate", async ({ page }) => {
  await page.route(`${PAYMENT_API}/quote`, async route => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        quote_id: "saved_quote_standard_002",
        quote: {
          total_minor: 12345,
          subtotal_minor: 10000,
          shipping_minor: 2345,
          discount_minor: 0,
          bulk_discount_minor: 0,
          code_discount_minor: 0,
          usd_ghs_rate: 12.5,
          shipping_method: "STANDARD",
          shipping_options: [{ method: "STANDARD", shipping_minor: 2345 }]
        }
      })
    });
  });
  await prepareCheckout(page);
  await page.locator("#pay-button").click();
  await expect(page.locator('input[name="shipping-method"][value="STANDARD"]')).toBeChecked();
  await expect(page.locator('input[name="shipping-method"][value="EXPRESS"]')).toHaveCount(0);
});
