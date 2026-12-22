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
  expect(cart.every(item => item.color === "")).toBeTruthy();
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
