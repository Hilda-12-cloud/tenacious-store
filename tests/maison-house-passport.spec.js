const { test, expect } = require("@playwright/test");

test("Maison House presents a welcome on arrival and a farewell before leaving", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem("maisonHouseWelcomed"));
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "You found your way here." })).toBeVisible();
  await page.getByRole("button", { name: "Enter the House" }).click();
  await page.getByRole("link", { name: /Open your Passport/ }).click();
  await expect(page.getByRole("heading", { name: "Every door leaves a story." })).toBeVisible();
  await page.getByRole("button", { name: "Stay a little longer" }).click();
  await expect(page.locator("#maisonDeparture")).toBeHidden();
  await page.getByRole("link", { name: /Open your Passport/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/account\.html#passport$/);
});

const { test, expect } = require("@playwright/test");

const API = "https://tenacious-payments.hildaocran3.workers.dev";

test("Maison house opens four rooms with all 22 existing product links", async ({ page }) => {
  await page.addInitScript(() => { sessionStorage.setItem("tenaciousCustomerSession", "passport-test-session"); sessionStorage.removeItem("maisonHouseWelcomed"); });
  let recordedDiscovery = null;
  await page.route(API + "/customer/discovery-passport/events", async route => {
    recordedDiscovery = route.request().postDataJSON();
    return route.fulfill({status:201,contentType:"application/json",body:JSON.stringify({ok:true,points_awarded:0,loyalty_effect:false})});
  });
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Enter the Maison." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You found your way here." })).toBeVisible();
  await page.getByRole("button", { name: "Enter the House" }).click();
  await expect(page.locator("#maisonWelcome")).toBeHidden();
  await expect(page.locator(".door")).toHaveCount(4);
  await expect(page.locator(".room")).toHaveCount(4);
  await expect(page.locator(".room .product")).toHaveCount(22);
  await expect(page.locator("#winter-silk .product")).toHaveCount(6);
  await expect(page.locator("#two-moon-night .product")).toHaveCount(5);
  await expect(page.locator("#orbit .product")).toHaveCount(6);
  await expect(page.locator("#phoenix-room .product")).toHaveCount(5);
  await expect(page.getByRole("link", { name: /Open your Passport/ })).toHaveAttribute("href", "account.html#passport");
  const discoveryRequest = page.waitForRequest(request => request.url() === API + "/customer/discovery-passport/events" && request.method() === "POST");
  await page.locator('.door[href="#winter-silk"]').click();
  await discoveryRequest;
  expect(recordedDiscovery).toEqual({event_type:"collection_explored",reference_key:"winter-silk"});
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

test("Maison House loads the shared language selector and supports French and Arabic RTL", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("tenaciousLanguage", "en");
    sessionStorage.setItem("maisonHouseWelcomed", "1");
    sessionStorage.setItem("tenaciousLanguage", "en");
  });
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  const selector = page.locator("#tenacious-language");
  await expect(selector).toBeVisible();
  await selector.selectOption("fr");
  await expect(page.getByRole("heading", { name: "Entrez dans la Maison." })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await selector.selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "ادخل إلى ميزون." })).toBeVisible();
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

test("language selector names Twi/Akan to match backend-supported language", async ({ page }) => {
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#tenacious-language option[value='tw']")).toHaveText("Twi / Akan");
});


test("homepage presents the Maison Tenacious front door before entering the four rooms", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const entrance = page.locator("#maison-entry");
  await expect(entrance).toBeVisible();
  await expect(entrance.getByText("MAISON", { exact: true })).toBeVisible();
  await expect(entrance.getByText("TENACIOUS", { exact: true })).toBeVisible();
  await expect(entrance.getByText("Resilient by Choice", { exact: true })).toBeVisible();
  await expect(entrance.getByRole("link", { name: /Open the Maison/ })).toHaveAttribute("href", "maison-house.html");
  await page.locator(".maison-entry__door-link").click();
  await expect(page).toHaveURL(/maison-house\.html$/);
  await expect(page.getByRole("heading", { name: "Enter the Maison." })).toBeVisible();
});

test("customer-facing Journal naming is Atelier Journal across homepage navigation and section", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".mobile-menu")).toContainText("Atelier Journal");
  await expect(page.locator("#journal .section-label")).toHaveText("Atelier Journal");
  await expect(page.locator("#journal .section-text")).toContainText("Maison Tenacious Atelier Journal");
});


test("Winter Silk presents the Maison name for the recycled hoodie", async ({ page }) => {
  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  const winterSilk = page.locator("#winter-silk");
  await expect(winterSilk.getByRole("link", { name: /The Aurelian — Recycled Hoodie/ })).toBeVisible();
  await expect(winterSilk).not.toContainText("Recycled Unisex Hoodie");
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
