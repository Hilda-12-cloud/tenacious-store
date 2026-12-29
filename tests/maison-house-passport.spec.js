const { test, expect } = require("@playwright/test");

async function enterStorefront(page) {
  const entrance = page.locator("#maison-entry");
  if (await entrance.count()) {
    const door = entrance.locator(".maison-entry__door-link");
    if (await door.isVisible()) await door.click();
  }
}

test("Maison House presents the approved single doorway and opens into the storefront", async ({ page }) => {
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "No address. It finds you." })).toBeVisible();
  await expect(page.locator(".door")).toHaveCount(2);
  await expect(page.locator(".room")).toHaveCount(0);
  await page.getByRole("button", { name: "Open the doors" }).click();
  await page.getByRole("link", { name: "Enter the Maison" }).click();
  await expect(page).toHaveURL(/index\.html$/);
  await expect(page.locator("#maison-entry")).toBeVisible();
});


const API = "https://tenacious-payments.hildaocran3.workers.dev";

test("Maison House doorway remains a sample-free entrance with no customer API calls", async ({ page }) => {
  let liveWorkerRequests = 0;
  await page.route("https://tenacious-payments.hildaocran3.workers.dev/**", async route => {
    liveWorkerRequests += 1;
    return route.abort();
  });
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "No address. It finds you." })).toBeVisible();
  await expect(page.locator(".room")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Enter the Maison" })).toHaveAttribute("href", "index.html");
  expect(liveWorkerRequests).toBe(0);
});

test("Maison Passport renders achievements and saves optional leaderboard privacy settings", async ({ page }) => {
  let savedProfile = { display_alias: null, leaderboard_opt_in: 0 };
  await page.addInitScript(() => sessionStorage.setItem("tenaciousCustomerSession", "passport-test-session"));
  await page.route(API + "/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: {
        "Access-Control-Allow-Origin": request.headers().origin || "https://maisontenacious.com",
        "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
        "Access-Control-Allow-Headers": "Authorization, Content-Type"
      }});
    }
    if (url.pathname === "/customer/me") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({customer:{id:"c1",email:"member@example.invalid",full_name:"Maison Member",created_at:"2026-01-01T00:00:00Z",total_orders:2,total_spent_minor:20000,loyalty_tier:"Standard"}})});
    if (url.pathname === "/customer/orders") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({orders:[]})});
    if (url.pathname === "/customer/reviews/eligible") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({eligible:[]})});
    if (url.pathname === "/customer/reviews") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({reviews:[]})});
    if (url.pathname === "/customer/passport") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({passport:{number:"MT-TEST01",issued_at:"2026-01-01T00:00:00Z",member_since:"2026-01-01T00:00:00Z",display_name:"Maison Member",account_tier:"Standard",paid_purchases:2,gifts_sent:1,gifts_received:0,growth_points:12,badges:[{badge_key:"growth_10",status:"active"}],milestones:[{key:"first_purchase",label:"First Maison purchase",achieved:true,achieved_at:"2026-01-02T00:00:00Z"}]}})});
    if (url.pathname === "/customer/achievements") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({summary:{earned:2,available:8},achievements:[{key:"growth_10",title:"Rising Spirit",description:"Reach 10 growth points.",category:"growth",status:"earned",earned_at:"2026-01-03T00:00:00Z"},{key:"five_purchases",title:"A Familiar Name",description:"Complete five paid Maison purchases.",category:"purchases",status:"locked"}]})});
    if (url.pathname === "/customer/growth") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({points:12,badges:[{badge_key:"growth_10",status:"active"}]})});
    if (url.pathname === "/customer/discovery-passport") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({passport:{total_discoveries:3,stamps:[{event_type:"collection_explored",count:2,last_at:"2026-01-04T00:00:00Z"},{event_type:"journal_read",count:1,last_at:"2026-01-05T00:00:00Z"}],recent:[{event_type:"journal_read",reference_key:"atelier-journal-1",created_at:"2026-01-05T00:00:00Z"}],points_awarded:0,loyalty_effect:false}})});
    if (url.pathname === "/customer/growth-profile" && request.method() === "GET") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(savedProfile)});
    if (url.pathname === "/customer/growth-profile" && request.method() === "PATCH") { savedProfile = request.postDataJSON(); return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,...savedProfile})}); }
    if (url.pathname === "/customer/leaderboard") return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({leaderboard:[{rank:1,alias:"HouseGuest",points:30}]})});
    return route.fulfill({status:404,contentType:"application/json",body:JSON.stringify({error:"not_found"})});
  });
  await page.goto("/account.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#dashboard")).toBeVisible();
  await page.getByRole("tab", { name: "Maison Passport" }).click();
  await expect(page.locator("#account-content")).toContainText("MT-TEST01");
  await expect(page.locator("#account-content")).toContainText("Achievement Gallery");
  await expect(page.locator("#account-content")).toContainText("Discovery record");
  await expect(page.locator("#account-content")).toContainText("Atelier Journal");
  await expect(page.locator("#account-content")).toContainText("Recorded discoveries");
  await expect(page.locator("#account-content")).toContainText("Rising Spirit");
  await expect(page.locator("#account-content")).toContainText("Steadfast Spirit");
  await expect(page.locator("#account-content")).toContainText("Tenacious Spirit");
  await page.locator(".passport-privacy-form input[type=text]").fill("HouseGuest");
  await page.locator(".passport-optin input").check();
  await page.getByRole("button", { name: "Save privacy settings" }).click();
  await expect(page.locator(".passport-note")).toContainText("saved");
  expect(savedProfile).toEqual({display_alias:"HouseGuest",leaderboard_opt_in:true});
  await expect(page.locator(".passport-leaderboard")).toContainText("HouseGuest");
});

test("Maison House doorway remains responsive and opens the same storefront on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "No address. It finds you." })).toBeVisible();
  await expect(page.locator("#portalWrap")).toBeVisible();
  await page.getByRole("button", { name: "Open the doors" }).click();
  await expect(page.getByRole("link", { name: "Enter the Maison" })).toBeVisible();
});


test("private preview Passport uses demo data and never calls the live Worker", async ({ page }) => {
  let liveWorkerRequests = 0;
  await page.addInitScript(() => { window.__MAISON_PREVIEW_TEST_MODE__ = true; });
  await page.route("https://tenacious-payments.hildaocran3.workers.dev/**", async route => {
    liveWorkerRequests += 1;
    return route.abort();
  });
  await page.goto("/account.html#passport", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#dashboard")).toBeVisible();
  await expect(page.locator(".maison-preview-ribbon")).toContainText("Demo data only");
  await expect(page.getByRole("tab", { name: "Maison Passport" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#account-content")).toContainText("MT-PREVIEW-0001");
  await expect(page.locator("#account-content")).toContainText("Achievement Gallery");
  await expect(page.locator("#account-content")).toContainText("Discovery record");
  await expect(page.locator("#account-content")).toContainText("Tenacious Spirit");
  await page.locator(".passport-privacy-form input[type=text]").fill("PreviewGuest");
  await page.locator(".passport-optin input").check();
  await page.getByRole("button", { name: "Save privacy settings" }).click();
  await expect(page.locator(".passport-note")).toContainText("saved");
  await expect(page.locator(".passport-leaderboard")).toContainText("PreviewGuest");
  expect(liveWorkerRequests).toBe(0);
});

test("language selector exposes the six supported release languages and preserves Twi for later review", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  const options = await page.locator("#tenacious-language option").evaluateAll(items => items.map(item => item.value));
  expect(options).toEqual(["en", "fr", "es", "pt", "ar", "de"]);
  await expect(page.locator("#tenacious-language option[value='tw']")).toHaveCount(0);
});


test("homepage links to the single Maison doorway before entering the storefront", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const entrance = page.locator("#maison-entry");
  await expect(entrance).toBeVisible();
  await expect(entrance.getByText("MAISON", { exact: true })).toBeVisible();
  await expect(entrance.getByText("TENACIOUS", { exact: true })).toBeVisible();
  await expect(entrance.getByText("Resilient by Choice", { exact: true })).toBeVisible();
  await expect(entrance.getByRole("link", { name: /Enter the Maison/ })).toHaveAttribute("href", "#home");
  await entrance.locator(".maison-entry__door-link").click();
  await expect(entrance).toHaveAttribute("aria-hidden", "true");
});

test("customer-facing Journal naming is Atelier Journal across homepage navigation and section", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  await expect(page.locator(".mobile-menu")).toContainText("Atelier Journal");
  await expect(page.locator("#journal .section-label")).toHaveText("Atelier Journal");
  await expect(page.locator("#journal .section-text")).toContainText("Stories beyond the garment");
});


test("Maison House does not expose the retired themed-room navigation", async ({ page }) => {
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "No address. It finds you." })).toBeVisible();
  await expect(page.getByText(/Winter Silk|Two-Moon Night|Phoenix Room|Orbit/)).toHaveCount(0);
  await expect(page.locator("a[href*='maison-experience-preview']")).toHaveCount(0);
});

test("Personal Concierge and Wardrobe Architect work safely with preview fixtures", async ({ page }) => {
  let conciergePayload;
  await page.addInitScript(() => { window.__MAISON_PREVIEW_TEST_MODE__ = true; });
  await page.route("https://tenacious-concierge-preview.hildaocran3.workers.dev/recommend", async route => {
    conciergePayload = route.request().postDataJSON();
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      answer: "I used your saved preferences to shape this accessory edit.",
      recommendations: [{ product_key: "demo-vesper", product_name: "The Vesper — Signature Carryall", category: "accessories", facts: "A spacious tote for daily essentials.", href: "all-over-print-large-tote-bag.html" }],
      follow_up_question: "Would you prefer a more structured or relaxed carryall?",
      basis: "preview_ai_sample_catalogue",
      note: "AI-assisted preview using a sample catalogue. Live availability is not confirmed."
    }) });
  });
  await page.goto("/personal-concierge.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "The Personal Concierge" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your Style Mirror" })).toBeVisible();
  await expect(page.locator("#notes")).toHaveValue("Clean lines, understated pieces");
  await page.locator("#categories input[value='accessories']").check();
  await page.locator("#colours").fill("black, ivory");
  await page.locator("#notes").fill("Minimal pieces for everyday use");
  await page.getByRole("button", { name: "Save my preferences" }).click();
  await expect(page.locator("#profile-status")).toContainText("saved");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#notes")).toHaveValue("Minimal pieces for everyday use");
  await expect(page.locator("#categories input[value='accessories']")).toBeChecked();
  await page.locator("#wardrobe-category").selectOption("accessories");
  await page.getByRole("button", { name: "Build my edit" }).click();
  await expect(page.locator("#wardrobe-results")).toContainText("The Vesper");
  await page.locator("#message").fill("I would like an understated everyday bag.");
  await page.getByRole("button", { name: "Ask the Concierge" }).click();
  await expect(page.locator("#chat-log")).toContainText("I used your saved preferences to shape this accessory edit.");
  await expect(page.locator("#recommendations")).toContainText("The Vesper");
  await expect(page.locator("#recommendations a.product-result-link")).toHaveAttribute("href", "all-over-print-large-tote-bag.html");
  await expect(page.locator("#chat-status")).toContainText("sample catalogue");
  expect(conciergePayload).toMatchObject({ request_type: "product_advice", preferences: { preferred_categories: ["apparel", "accessories"], preferred_colours: ["black", "ivory"], style_notes: "Minimal pieces for everyday use" } });
});
