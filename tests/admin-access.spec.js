const { test, expect } = require("@playwright/test");
const { readdirSync } = require("node:fs");
const { randomUUID } = require("node:crypto");
const { join, relative, sep } = require("node:path");

const ADMIN_API = "https://tenacious-payments.hildaocran3.workers.dev";

test.use({ trace: "off" });

function findHtmlPages(directory = process.cwd()) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory() && ![".git", "node_modules", "test-results", "playwright-report"].includes(entry.name)) {
      return findHtmlPages(absolutePath);
    }
    return entry.isFile() && entry.name.endsWith(".html")
      ? [relative(process.cwd(), absolutePath).split(sep).join("/")]
      : [];
  });
}

const htmlPages = findHtmlPages();

test("public admin entry validates, rejects, and clears administrator access", async ({ page }) => {
  const acceptedToken = randomUUID();
  const requests = [];

  await page.route(`${ADMIN_API}/admin/reviews**`, async route => {
    const authorized = (route.request().headers().authorization || "") === `Bearer ${acceptedToken}`;
    await route.fulfill({
      status: authorized ? 200 : 401,
      contentType: "application/json",
      body: JSON.stringify(authorized ? { reviews: [] } : { error: "Unauthorized" })
    });
  });

  await page.route(`${ADMIN_API}/admin/customers**`, async route => {
    const request = route.request();
    const authorization = request.headers().authorization || "";
    const url = new URL(request.url());
    const authorized = authorization === `Bearer ${acceptedToken}`;
    requests.push({
      authorized,
      hasAuthorization: Boolean(authorization),
      urlHasCredential: url.searchParams.has("token") || url.searchParams.has("authorization")
    });
    await route.fulfill({
      status: authorized ? 200 : 401,
      contentType: "application/json",
      body: JSON.stringify(authorized
        ? { customers: [{ id: "customer-1", name: "Test Customer", email: "customer@example.com" }], total: 1, total_pages: 1, page: 1 }
        : { error: "Unauthorized" })
    });
  });

  await page.goto("/admin/");
  await expect(page).toHaveURL(/\/admin-customers\.html$/);
  await expect(page.getByRole("heading", { name: "Administrator sign in" })).toBeVisible();
  await expect(page.locator("#signin-overlay")).toBeVisible();

  const rejectedToken = randomUUID();
  await page.locator("#admin-token").fill(rejectedToken);
  await page.locator("#signin-button").click();
  await expect(page.locator("#signin-status")).toContainText("Access denied");
  await expect(page.locator("#signin-overlay")).toBeVisible();
  await expect(page.locator("#admin-token")).toHaveValue("");
  expect(await page.evaluate(() => ({
    local: localStorage.length,
    session: Object.keys(sessionStorage).filter(key => key !== "tenaciousAdminShortcut")
  }))).toEqual({ local: 0, session: [] });

  await page.locator("#admin-token").fill(acceptedToken);
  await page.locator("#signin-button").click();
  await expect(page.locator("#signin-overlay")).toBeHidden();
  await expect(page.locator("#signout")).toBeVisible();
  await expect(page.locator("#customer-rows")).toContainText("Test Customer");
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("tenaciousAdminShortcut"))).toBe("1");
  expect(await page.evaluate(() => ({
    local: localStorage.length,
    sessionKeys: Object.keys(sessionStorage)
  }))).toEqual({ local: 0, sessionKeys: ["tenaciousAdminShortcut"] });

  await page.locator("#signout").click();
  await expect(page.locator("#signin-overlay")).toBeVisible();
  await expect(page.locator("#signout")).toBeHidden();
  await expect(page.locator("#admin-token")).toHaveValue("");
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
  expect(requests).toEqual([
    { authorized: false, hasAuthorization: true, urlHasCredential: false },
    { authorized: true, hasAuthorization: true, urlHasCredential: false },
    { authorized: true, hasAuthorization: true, urlHasCredential: false }
  ]);
});

test("administrator can inspect and add a customer-only product recommendation", async ({ page }) => {
  const token = randomUUID();
  const recommendations = [];
  await page.route(`${ADMIN_API}/admin/reviews**`, route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ reviews: [] })
  }));
  await page.route(`${ADMIN_API}/admin/customers**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    if ((request.headers().authorization || "") !== `Bearer ${token}`) {
      return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "unauthorized" }) });
    }
    if (url.pathname === "/admin/customers/customer-1/recommendations" && request.method() === "POST") {
      const body = request.postDataJSON();
      recommendations.push({ product_key: body.product_key, product_name: "Classic Dad Hat", source: "admin", request_type: "manual", reason: body.reason, status: "active", created_at: "2026-12-22T00:00:00.000Z" });
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    }
    if (url.pathname === "/admin/customers/customer-1") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        customer: { id: "customer-1", full_name: "Test Customer", email: "customer@example.com", total_orders: 1, total_spent_minor: 5000, loyalty_tier: "Standard" },
        orders: [],
        recommendations
      }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      customers: [{ id: "customer-1", full_name: "Test Customer", email: "customer@example.com", total_orders: 1, total_spent_minor: 5000, loyalty_tier: "Standard" }],
      total: 1, total_pages: 1, page: 1
    }) });
  });

  await page.goto("/admin-customers.html");
  await page.locator("#admin-token").fill(token);
  await page.locator("#signin-button").click();
  await page.getByRole("button", { name: "Test Customer" }).click();
  await expect(page.locator("#recommendation-form")).toBeVisible();
  await page.locator("#recommendation-product-key").fill("16");
  await page.locator("#recommendation-reason").fill("A considered accessory based on the customer's preferences.");
  await page.locator("#recommendation-form button[type=submit]").click();
  await expect(page.locator("#detail-recommendations")).toContainText("Classic Dad Hat");
  await expect(page.locator("#detail-recommendations")).toContainText("A considered accessory");
  expect(recommendations).toHaveLength(1);
  expect(recommendations[0].product_key).toBe("16");
});

test("administrator can approve verified product reviews from the moderation workspace", async ({ page }) => {
  const token = randomUUID();
  let pending = [{
    id: "review-1",
    product_key: "1",
    product_name: "Sherpa Blanket",
    rating: 5,
    title: "Beautiful quality",
    body: "The finish and quality exceeded my expectations.",
    status: "pending",
    full_name: "Verified Buyer",
    email: "buyer@example.invalid",
    order_ref: "MT-REVIEW-1",
    created_at: "2026-12-21T12:00:00.000Z"
  }];
  let decision = null;
  await page.route(`${ADMIN_API}/admin/customers**`, route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ customers: [], total: 0, total_pages: 1, page: 1 })
  }));
  await page.route(`${ADMIN_API}/admin/reviews**`, async route => {
    const request = route.request();
    if ((request.headers().authorization || "") !== `Bearer ${token}`) {
      return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "unauthorized" }) });
    }
    const url = new URL(request.url());
    if (request.method() === "POST" && url.pathname.endsWith("/moderate")) {
      decision = request.postDataJSON();
      pending = [];
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, status: decision.status }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reviews: pending }) });
  });

  await page.goto("/admin-customers.html");
  await page.locator("#admin-token").fill(token);
  await page.locator("#signin-button").click();
  await expect(page.locator(".moderation-card")).toContainText("Beautiful quality");
  await page.locator(".moderation-card button").filter({ hasText: "Approve" }).click();
  await expect(page.locator("#pending-reviews")).toContainText("There are no product reviews awaiting moderation.");
  expect(decision.status).toBe("approved");
});

test("storefront administrator footer link and product grid fit every configured viewport", async ({ page }) => {
  await page.goto("/index.html");
  const adminLink = page.locator("footer a[href='/admin/']");
  await expect(adminLink).toHaveText("Administrator");
  await expect(adminLink).toBeVisible();
  await page.locator("#tenacious-language").selectOption("fr");
  await expect(adminLink).toHaveText("Administrateur");
  await page.locator("#tenacious-language").selectOption("en");
  await expect(adminLink).toHaveText("Administrator");
  await expect(page.locator("#productGrid .product-card").first()).toBeVisible();

  const layout = await page.evaluate(() => ({
    width: window.innerWidth,
    viewportWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    columns: getComputedStyle(document.querySelector("#productGrid"))
      .gridTemplateColumns.split(" ").length
  }));
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
  if (layout.width >= 1360) {
    expect(layout.columns).toBe(4);
  } else if (layout.width > 1000) {
    expect(layout.columns).toBe(3);
  } else {
    expect(layout.columns).toBe(2);
  }
});

test("all static pages fit the desktop viewport without horizontal overflow", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Full-page layout audit runs on desktop only");
  test.setTimeout(120000);
  const overflow = [];

  for (const htmlPath of htmlPages) {
    await page.goto(`/${encodeURI(htmlPath)}`, { waitUntil: "domcontentloaded" });
    const widths = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
      offenders: Array.from(document.body.querySelectorAll("*"))
        .map(element => ({
          tag: element.tagName,
          className: typeof element.className === "string" ? element.className : "",
          right: Math.round(element.getBoundingClientRect().right),
          width: Math.round(element.getBoundingClientRect().width)
        }))
        .filter(element => element.right > document.documentElement.clientWidth + 1)
        .slice(0, 5)
    }));
    if (widths.content > widths.viewport + 1) {
      overflow.push({ page: htmlPath, excess: widths.content - widths.viewport, offenders: widths.offenders });
    }
  }

  expect(overflow).toEqual([]);
});
