const { test, expect } = require("@playwright/test");

test("Atelier Journal preserves its editorial purpose and opens Notes from the Maison", async ({ page }) => {
  await page.goto("/index.html#journal", { waitUntil: "domcontentloaded" });
  const journal = page.locator("#journal");
  await expect(journal.getByText("Stories beyond", { exact: false }).first()).toBeVisible();
  await expect(journal).toContainText("resilience");
  await expect(journal).toContainText("creativity");
  await expect(journal).toContainText("culture");
  await expect(journal.getByRole("link", { name: "Read the Note" })).toHaveAttribute("href", "stories/notes-from-the-maison-001.html");
  await expect(journal.locator('a[href^="stories/"]')).toHaveCount(23);
});

test("Notes from the Maison is editorial, not a product listing", async ({ page }) => {
  await page.goto("/stories/notes-from-the-maison-001.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "WHY WE CHOOSE INTENTION OVER NOISE" })).toBeVisible();
  await expect(page.locator("body")).toContainText("resilience");
  await expect(page.locator("body")).toContainText("creativity");
  await expect(page.locator("body")).toContainText("culture");
  await expect(page.locator("body")).toContainText("Move with purpose. Leave room for meaning.");
  await expect(page.getByRole("link", { name: /BACK TO THE JOURNAL/i })).toHaveAttribute("href", "../index.html#journal");
});
