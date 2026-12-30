const { test, expect } = require("@playwright/test");

async function enterStorefront(page) {
  const entrance = page.locator("#maison-entry");
  if (await entrance.count()) {
    const door = entrance.locator(".maison-entry__door-link");
    if (await door.isVisible()) await door.click();
  }
}

test("Maison Living filter uses the new Maison collection taxonomy", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  await page.locator('[data-filter="lifestyle"]').click();
  await expect(page.locator("#productGrid .product-card")).toHaveCount(4);
  await expect(page.locator("#productGrid")).toContainText("Maison Living");
});

test("shop collection labels follow the live Maison catalogue taxonomy", async ({ page }) => {
  await page.addInitScript(() => { window.__TENACIOUS_ENABLE_MAISON_API__ = true; });
  await page.route("https://tenacious-payments.hildaocran3.workers.dev/maison/catalogue", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      products: [{
        product_key: "1",
        collection: "Maison Accessories",
        edit: "The Live Edit"
      }]
    })
  }));
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const blanket = page.locator("#productGrid .product-card").filter({ hasText: "The Serein — Embroidered Throw" }).first();
  await expect(blanket.locator(".product-category")).toHaveText("Maison Accessories · The Live Edit");
});

test("Pairing Atelier adds both selected pieces using existing cart identifiers", async ({ page }) => {
  await page.goto("/pairing-atelier.html", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => localStorage.removeItem("tenaciousCart"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator('[data-pair="living"] .add-pair').click();

  const cart = await page.evaluate(() => JSON.parse(localStorage.getItem("tenaciousCart") || "[]"));
  expect(cart).toHaveLength(2);
  expect(cart.map(item => item.id).sort((a, b) => a - b)).toEqual([1, 12]);
  expect(cart.every(item => item.quantity === 1)).toBeTruthy();
  expect(cart.every(item => item.size === "One Size")).toBeTruthy();
  expect(cart.every(item => item.color === "")).toBeTruthy();
});

test("Pairing Atelier uses live backend prices and real variant options when available", async ({ page }) => {
  await page.addInitScript(() => { window.__TENACIOUS_ENABLE_MAISON_API__ = true; });
  await page.route("https://tenacious-payments.hildaocran3.workers.dev/maison/pairings", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      pairings: [{
        slug: "living-ritual",
        items: [
          {
            product_key: "1",
            base_price_minor: 9900,
            currency: "USD",
            default_color: null,
            default_size: "One Size",
            variants: [{ size: "One Size", color: null, price_minor: 12500, currency: "USD" }]
          },
          {
            product_key: "12",
            base_price_minor: 3200,
            currency: "USD",
            default_color: null,
            default_size: "One Size",
            variants: [{ size: "One Size", color: null, price_minor: 3500, currency: "USD" }]
          }
        ]
      }]
    })
  }));
  await page.goto("/pairing-atelier.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-pair="living"] [data-price]').first()).toContainText("125");
  await expect(page.locator('[data-pair="living"] [data-total]')).toContainText("160");
  await page.evaluate(() => localStorage.removeItem("tenaciousCart"));
  await page.locator('[data-pair="living"] .add-pair').click();
  const cart = await page.evaluate(() => JSON.parse(localStorage.getItem("tenaciousCart") || "[]"));
  expect(cart.find(item => item.id === 1).price).toBe(125);
  expect(cart.find(item => item.id === 12).price).toBe(35);
});

test("Pairing Atelier includes the second Maison Living combination", async ({ page }) => {
  await page.goto("/pairing-atelier.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pairing")).toHaveCount(3);
  await expect(page.locator('[data-pair="table"]')).toContainText("The Table Ritual");
  await page.evaluate(() => localStorage.removeItem("tenaciousCart"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator('[data-pair="table"] .add-pair').click();

  const cart = await page.evaluate(() => JSON.parse(localStorage.getItem("tenaciousCart") || "[]"));
  expect(cart.map(item => item.id).sort((a, b) => a - b)).toEqual([9, 22]);
  expect(cart.find(item => item.id === 9).size).toBe("25 oz");
  expect(cart.find(item => item.id === 22).size).toBe("11 oz");
  expect(cart.every(item => item.color === "")).toBeTruthy();
});

test("Customer account lets a verified buyer submit a review for a paid order item", async ({ page }) => {
  let submitted = false;
  
  await page.route("https://tenacious-payments.hildaocran3.workers.dev/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    // Authorization triggers a browser CORS preflight for this cross-origin API.
    // Answer it explicitly so the test exercises the authenticated GET/POST routes.
    if (request.method() === "OPTIONS") {
      return route.fulfill({
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": request.headers().origin || "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type"
        }
      });
    }
    if (url.pathname === "/customer/me") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ customer: { id: "customer-1", email: "buyer@example.invalid", full_name: "Test Buyer", total_orders: 1 } }) });
    }
    if (url.pathname === "/customer/orders") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ orders: [] }) });
    }
    if (url.pathname === "/customer/reviews/eligible") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ eligible: submitted ? [] : [{ order_item_id: "item-1", product_key: "1", product_name: "Sherpa Blanket", order_ref: "MT-TEST-1" }] }) });
    }
    if (url.pathname === "/customer/reviews" && request.method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reviews: submitted ? [{ title: "Excellent", body: "The finish and quality were excellent.", status: "pending" }] : [] }) });
    }
    if (url.pathname === "/customer/reviews" && request.method() === "POST") {
      submitted = true;
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, status: "pending" }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "not_found" }) });
  });

  await page.goto("/account.html", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => sessionStorage.setItem("tenaciousCustomerSession", "review-test-session"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#dashboard")).toBeVisible();
  await page.getByRole("tab", { name: "Product reviews" }).click();
  await expect(page.locator(".review-form")).toHaveCount(1);
  await page.locator(".review-form textarea").fill("The finish and quality were excellent.");
  await page.locator(".review-form button[type=submit]").click();
  await expect(page.locator("#dashboard-status")).toContainText("submitted for moderation");
  await expect(page.locator(".review-record")).toContainText("Excellent");
});

test("Hero slideshow runs its horizontal animation on desktop and mobile", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const slideshow = page.locator(".hero-slide").first();
  await expect(slideshow).toHaveCount(1);

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 }
  ]) {
    await page.setViewportSize(viewport);
    const animation = await slideshow.evaluate(element => {
      const style = getComputedStyle(element);
      const running = element.getAnimations().some(item => item.playState === "running");
      return {
        name: style.animationName,
        duration: style.animationDuration,
        transform: style.transform,
        running
      };
    });
    expect(animation.name).toBe("tenaciousSlideShow");
    expect(animation.duration).toBe("115s");
    expect(animation.running).toBeTruthy();
  }
});

test("Pairing Atelier preserves the customer's selected hat colour", async ({ page }) => {
  await page.goto("/pairing-atelier.html", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => localStorage.removeItem("tenaciousCart"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator('[data-pair="carry"] [aria-label="Hat colour"]').selectOption("Navy");
  await page.locator('[data-pair="carry"] .add-pair').click();

  const cart = await page.evaluate(() => JSON.parse(localStorage.getItem("tenaciousCart") || "[]"));
  const hat = cart.find(item => item.id === 16);
  expect(hat).toBeTruthy();
  expect(hat.color).toBe("Navy");
  expect(hat.size).toBe("One Size");
  expect(cart.find(item => item.id === 8).color).toBe("");
});
