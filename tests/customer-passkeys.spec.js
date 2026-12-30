const { test, expect } = require("@playwright/test");

const PASSKEY_API = "https://api.maisontenacious.com";
const COMMERCE_API = "https://tenacious-payments.hildaocran3.workers.dev";

test("passkey controls stay hidden until the first-party service is reachable", async ({ page }) => {
  await page.route(PASSKEY_API + "/health", route => route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ status: "unavailable" })
  }));
  await page.goto("/account.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#passkey-signin")).toBeHidden();
  await expect(page.locator("#passkey-register")).toBeHidden();
});

test("approved passkey service reveals the passkey sign-in control", async ({ page }) => {
  await page.route(PASSKEY_API + "/health", route => route.fulfill({
    status: 200,
    headers: { "access-control-allow-origin": "*", "content-type": "application/json" },
    body: JSON.stringify({ status: "ok", service: "passkeys" })
  }));
  await page.goto("/account.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#passkey-signin")).toBeVisible();
  await expect(page.locator("#dashboard")).toBeHidden();
  await expect(page.locator("#passkey-register")).not.toHaveAttribute("hidden");
});

test("stale customer sessions are told to reauthenticate before passkey registration", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("tenaciousCustomerSession", "test-bearer-session-token");
  });
  await page.route(COMMERCE_API + "/customer/me", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ customer: { id: "test-customer", email: "test@example.invalid", full_name: "Test Customer" } })
  }));
  await page.route(COMMERCE_API + "/customer/orders", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ orders: [] })
  }));
  await page.route(PASSKEY_API + "/health", route => route.fulfill({
    status: 200,
    headers: { "access-control-allow-origin": "*", "content-type": "application/json" },
    body: JSON.stringify({ status: "ok", service: "passkeys" })
  }));
  await page.route(PASSKEY_API + "/customer/passkeys/register/options", route => {
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "POST,OPTIONS",
          "access-control-allow-headers": "Authorization,Content-Type"
        }
      });
    }
    return route.fulfill({
      status: 403,
      headers: { "access-control-allow-origin": "*", "content-type": "application/json" },
      body: JSON.stringify({ error: "recent_authentication_required" })
    });
  });
  await page.goto("/account.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#dashboard")).toBeVisible();
  await page.locator("#passkey-register").click();
  await expect(page.locator("#dashboard-status")).toContainText("sign out and sign in again with your email link");
});
