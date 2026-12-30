const { test, expect } = require("@playwright/test");

test("Maison Before Care presents all six pre-purchase guidance areas", async ({ page }) => {
  await page.goto("/maison-before-care.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Maison Before Care" })).toBeVisible();
  for (const heading of ["Maison Fit Confidence","The Style Mirror","Know Your Piece","Maison Gift Planner","The Purchase Preview","The Final Confidence Check"]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Open your Style Mirror" })).toHaveAttribute("href", "personal-concierge.html");
  await expect(page.locator("body")).toContainText("live checkout is the authority");
});

test("Maison House and Personal Concierge link to Before Care", async ({ page }) => {
  await page.addInitScript(() => { window.__MAISON_PREVIEW_TEST_MODE__ = true; });
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator('a[href$="maison-before-care.html"]')).toHaveAttribute("href", "maison-before-care.html");
  await page.goto("/personal-concierge.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator('a[href$="maison-before-care.html"]')).toHaveAttribute("href", "maison-before-care.html");
});
