const { test, expect } = require("@playwright/test");

const REVIEWS_API = "https://tenacious-payments.hildaocran3.workers.dev";

test("product detail pages display only approved verified customer reviews", async ({ page }) => {
  await page.addInitScript(() => { window.__TENACIOUS_ENABLE_MAISON_API__ = true; });
  await page.route(`${REVIEWS_API}/products/1/reviews`, route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      product: { product_key: "1", product_name: "Embroidered Premium Sherpa Blanket" },
      summary: { review_count: 1, average_rating: 5 },
      reviews: [{
        rating: 5,
        title: "Beautiful quality",
        body: "The finish is excellent. <img src=x onerror=alert(1)>",
        created_at: "2026-12-21T12:00:00.000Z",
        verified_purchase: true
      }]
    })
  }));
  await page.goto("/blanket.html", { waitUntil: "domcontentloaded" });
  const section = page.locator(".customer-reviews");
  await expect(section.getByRole("heading", { name: "Customer reviews" })).toBeVisible();
  await expect(section).toContainText("Average rating: 5.0/5");
  await expect(section).toContainText("Beautiful quality");
  await expect(section).toContainText("Verified purchase");
  await expect(section.locator("img")).toHaveCount(0);
  await expect(section).toContainText("<img src=x onerror=alert(1)>");
});

test("product review display handles a product with no approved reviews", async ({ page }) => {
  await page.addInitScript(() => { window.__TENACIOUS_ENABLE_MAISON_API__ = true; });
  await page.route(`${REVIEWS_API}/products/12/reviews`, route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ product: { product_key: "12" }, summary: { review_count: 0, average_rating: 0 }, reviews: [] })
  }));
  await page.goto("/round-mouse-pad.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".customer-reviews")).toContainText("No approved reviews yet.");
});
