const { test, expect } = require("@playwright/test");

test("Maison After Care explains the post-purchase journey and support boundaries", async ({ page }) => {
  await page.goto("/maison-after-care.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Maison After Care" })).toBeVisible();
  for (const heading of ["The Order Journey","The Arrival Review","Care for Your Piece","Maison Support","Returns & Order Changes","Maison Passport"]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Email support@maisontenacious.com" })).toHaveAttribute("href", "mailto:support@maisontenacious.com");
  await expect(page.locator("body")).toContainText("does not create a new delivery guarantee");
  await expect(page.getByRole("link", { name: "Revisit Before Care" })).toHaveAttribute("href", "maison-before-care.html");
});

test("Maison House, Before Care and Personal Concierge link to After Care", async ({ page }) => {
  await page.addInitScript(() => { window.__MAISON_PREVIEW_TEST_MODE__ = true; });
  for (const path of ["/maison-house.html","/maison-before-care.html","/personal-concierge.html"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator('a[href$="maison-after-care.html"]')).toHaveAttribute("href", "maison-after-care.html");
  }
});
