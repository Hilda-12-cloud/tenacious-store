const { test, expect } = require("@playwright/test");

test("Maison Living filter uses the new Maison collection taxonomy", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.locator('[data-filter="lifestyle"]').click();
  await expect(page.locator("#productGrid .product-card")).toHaveCount(4);
  await expect(page.locator("#productGrid")).toContainText("Maison Living");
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
});
