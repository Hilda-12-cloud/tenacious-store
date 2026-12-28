const { test, expect } = require("@playwright/test");


const catalogueCases = [
  ["Embroidered Premium Sherpa Blanket", "The Serein — Embroidered Throw"],
  ["Laptop Sleeve", "The Folio — Protective Sleeve"],
  ["All-Over Print Recycled Unisex Hoodie", "The Aurelian — Recycled Hoodie"],
  ["Unisex Oversized Tie-Dye T-Shirt", "The Chromatique — Oversized Tee"],
  ["All-Over-Print Neck Gaiter", "The Veil — Convertible Gaiter"],
  ["Unisex Urban Sweatpants", "The Continuance — Fleece Trouser"],
  ["Organic Ribbed Beanie", "The Ruelle — Ribbed Beanie"],
  ["All-Over Print Large Tote Bag", "The Vesper — Signature Carryall"],
  ["Travel Mug with Handle", "The Passage — Travel Vessel"],
  ["Women's Columbia Fleece Vest", "The Altitude — Fleece Gilet"],
  ["Unisex Organic Raglan Sweatshirt", "The Héritage — Organic Sweatshirt"],
  ["Round Mouse Pad", "The Meridian — Circular Desk Mat"],
  ["Toddler Pullover Fleece Hoodie", "The Petit Atelier — Fleece Hoodie"],
  ["Women's Pajama Shorts", "The Nocturne — Lounge Short"],
  ["Youth Cotton Crew Neck T-Shirt", "The Petite Form — Cotton Tee"],
  ["Classic Dad Hat", "The Insignia — Cotton Cap"],
  ["Snap Case", "The Étoile — Signature Case"],
  ["Recycled Long Sleeve Crop Top", "The Forme — Sculpted Crop"],
  ["Recycled High-Waisted Bikini", "The Néréide — High-Waist Bikini"],
  ["Men's Rash Guard", "The Tidal — Men's Swim Layer"],
  ["Women's Rash Guard", "The Selene — Women's Swim Layer"],
  ["White Glossy Mug", "The Stillpoint — Ceramic Cup"]
];

const cases = [
  ["All-Over Print Large Tote Bag", "The Vesper — Signature Carryall"],
  ["All-Over Print Recycled Long Sleeve Crop Top", "The Forme — Sculpted Crop"],
  ["All-Over Print Women's Pajama Shorts", "The Nocturne — Lounge Short"],
  ["All-Over Print Youth Cotton Crew Neck T-Shirt", "The Petite Form — Cotton Tee"],
  ["Embroidered Premium Sherpa Blanket", "The Serein — Embroidered Throw"],
  ["Classic Dad Hat", "The Insignia — Cotton Cap"],
  ["All-Over Print Recycled High-Waisted Bikini", "The Néréide — High-Waist Bikini"],
  ["All-Over Print Recycled Unisex Hoodie", "The Aurelian — Recycled Hoodie"],
  ["Snap Case for iPhone", "The Étoile — Signature Case"],
  ["Laptop Sleeve", "The Folio — Protective Sleeve"],
  ["All-Over Print Men's Rash Guard", "The Tidal — Men's Swim Layer"],
  ["All-Over Print Neck Gaiter", "The Veil — Convertible Gaiter"],
  ["Organic Ribbed Beanie", "The Ruelle — Ribbed Beanie"],
  ["Round Mouse Pad", "The Meridian — Circular Desk Mat"],
  ["Unisex Oversized Tie-Dye T-Shirt", "The Chromatique — Oversized Tee"],
  ["Toddler Pullover Fleece Hoodie", "The Petit Atelier — Fleece Hoodie"],
  ["Travel Mug with a Handle", "The Passage — Travel Vessel"],
  ["Unisex Organic Raglan Sweatshirt", "The Héritage — Organic Sweatshirt"],
  ["Unisex Urban Sweatpants", "The Continuance — Fleece Trouser"],
  ["White Glossy Mug", "The Stillpoint — Ceramic Cup"],
  ["Women's Columbia Fleece Vest", "The Altitude — Fleece Gilet"],
  ["All-Over Print Women's Rash Guard", "The Selene — Women's Swim Layer"]
];

test("all 22 Maison display names resolve without changing technical cart names", async ({ page }) => {
  await page.goto("/cart.html", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() => Boolean(window.MaisonProductNames))).toBe(true);
  const resolved = await page.evaluate(items => items.map(([name]) => window.MaisonProductNames.displayName(name)), cases);
  expect(resolved).toEqual(cases.map(([, displayName]) => displayName));
  expect(await page.evaluate(() => window.MaisonProductNames.count)).toBe(22);
  const prose = await page.evaluate(() =>
    window.MaisonProductNames.displayText("The Laptop Sleeve and our Embroidered Premium Sherpa Blanket.")
  );
  expect(prose).toBe("The Folio — Protective Sleeve and The Serein — Embroidered Throw.");
  const pairingAliases = await page.evaluate(() => [
    window.MaisonProductNames.displayName("Sherpa Blanket"),
    window.MaisonProductNames.displayName("Large Tote Bag")
  ]);
  expect(pairingAliases).toEqual([
    "The Serein — Embroidered Throw",
    "The Vesper — Signature Carryall"
  ]);
});


test("all 22 production catalogue product names resolve to their Maison display names", async ({ page }) => {
  await page.goto("/cart.html", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() => Boolean(window.MaisonProductNames))).toBe(true);
  const resolved = await page.evaluate(items => items.map(([name]) => window.MaisonProductNames.displayName(name)), catalogueCases);
  expect(resolved).toEqual(catalogueCases.map(([, displayName]) => displayName));
});

test("shopping bag shows Maison name while stored cart identity remains original", async ({ page }) => {
  const originalName = "All-Over Print Large Tote Bag";
  await page.addInitScript(name => {
    localStorage.setItem("tenaciousCart", JSON.stringify([{
      name, price: 42, image: "test-product.png", quantity: 1, color: "Black", size: "One Size"
    }]));
  }, originalName);
  await page.goto("/cart.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".item-info h2")).toHaveText("The Vesper — Signature Carryall");
  const storedName = await page.evaluate(() => JSON.parse(localStorage.getItem("tenaciousCart"))[0].name);
  expect(storedName).toBe(originalName);
});

test("product detail heading uses the Maison name", async ({ page }) => {
  await page.goto("/hoodie.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".product-info h1")).toHaveText("The Aurelian — Recycled Hoodie");
  await expect(page).toHaveTitle(/The Aurelian — Recycled Hoodie/);
  expect(await page.evaluate(() =>
    window.MaisonProductNames.displayText("Laptop Sleeve")
  )).toBe("The Folio — Protective Sleeve");
});

test("checkout summary uses Maison display name without changing the stored order identity", async ({ page }) => {
  const originalName = "All-Over Print Large Tote Bag";
  await page.addInitScript(name => {
    localStorage.setItem("tenaciousCart", JSON.stringify([{
      name, price: 42, image: "test-product.png", quantity: 1, color: "Black", size: "One Size"
    }]));
  }, originalName);
  await page.goto("/checkout.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".summary-item span").first()).toHaveText("The Vesper — Signature Carryall × 1");
  const storedName = await page.evaluate(() => JSON.parse(localStorage.getItem("tenaciousCart"))[0].name);
  expect(storedName).toBe(originalName);
});


test("storefront quick view presents the coordinated product description", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.locator(".quick-view").first().click();
  await expect(page.locator("#modalDescription")).not.toBeEmpty();
});


test("customer price estimator calculates selected Maison pieces without exposing admin cost data", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const picker = page.locator("#estimator-product");
  await expect.poll(() => picker.locator("option").count()).toBeGreaterThan(0);
  const folioId = await picker.locator("option").filter({ hasText: "The Folio — Protective Sleeve" }).getAttribute("value");
  expect(folioId).toBeTruthy();
  await picker.selectOption(folioId);
  await page.locator("#estimator-quantity").fill("2");
  await page.locator("#estimator-add").click();
  await expect(page.locator("#estimator-lines")).toContainText("The Folio — Protective Sleeve");
  await expect(page.locator("#estimator-lines")).toContainText("Qty 2");
  await expect(page.locator("#estimator-total")).not.toHaveText("—");
  await expect(page.locator("#calc-production, #calc-profit-result")).toHaveCount(0);
  await page.locator("#currencySelector").selectOption("GHS");
  await expect(page.locator("#estimator-currency-note")).toContainText("GHS");
});
