(function () {
  "use strict";
  var host = location.hostname;
  var isPreviewHost = host === "feature-maison-house-passpor.tenacious-store.pages.dev" || (/^[a-f0-9]{8}\.tenacious-store\.pages\.dev$/.test(host) && !["6ad668cc", "4e1a75cd"].includes(host.split(".")[0]));
  if (!isPreviewHost && window.__MAISON_PREVIEW_TEST_MODE__ !== true) return;
  var API_HOST = "tenacious-payments.hildaocran3.workers.dev";
  var sessionKey = "tenaciousCustomerSession";
  var token = "maison-preview-demo-session";
  var profile = { display_alias: null, leaderboard_opt_in: 0 };
  var styleMirror = { preferred_categories: ["apparel", "accessories"], usual_sizes: { apparel: "M" }, preferred_colours: ["black", "ivory"], style_notes: "Clean lines, understated pieces", budget: { min_minor: null, max_minor: null, currency: "USD" }, updated_at: "2026-02-14T00:00:00Z" };
  try { var savedStyleMirror = sessionStorage.getItem("maisonPreviewStyleMirror"); if (savedStyleMirror) styleMirror = Object.assign(styleMirror, JSON.parse(savedStyleMirror)); } catch (_) {}
  var customer = { id: "preview-member", email: "preview-member@example.invalid", full_name: "Maison Preview Member", created_at: "2026-01-12T00:00:00Z", total_orders: 3, total_spent_minor: 48500, loyalty_tier: "Standard" };
  var orders = [{ order_reference: "MT-DEMO-001", status: "fulfilled", order_date: "2026-02-14T00:00:00Z", total: 245, currency: "GHS", carrier: "Demo carrier", shipment_status: "Delivered" }];
  var passport = { number: "MT-PREVIEW-0001", issued_at: "2026-01-12T00:00:00Z", member_since: "2026-01-12T00:00:00Z", display_name: "Maison Preview Member", account_tier: "Standard", paid_purchases: 3, gifts_sent: 1, gifts_received: 0, growth_points: 24, milestones: [{ key: "first_purchase", label: "First Maison purchase", achieved: true, achieved_at: "2026-01-14T00:00:00Z" }, { key: "five_purchases", label: "Five paid Maison purchases", achieved: false }] };
  var achievements = { summary: { earned: 2, available: 8 }, achievements: [
    { key: "first_purchase", title: "A First Chapter", description: "Complete your first Maison purchase.", status: "earned", earned_at: "2026-01-14T00:00:00Z" },
    { key: "growth_10", title: "Rising Spirit", description: "Reach 10 growth points.", status: "earned", earned_at: "2026-01-20T00:00:00Z" },
    { key: "five_purchases", title: "A Familiar Name", description: "Complete five paid Maison purchases.", status: "locked" }
  ] };
  var growth = { points: 24, badges: [{ badge_key: "growth_10", status: "active" }, { badge_key: "growth_20", status: "active" }] };
  var discovery = { passport: { total_discoveries: 5, stamps: [{ event_type: "collection_explored", count: 2 }, { event_type: "journal_read", count: 1 }, { event_type: "category_explored", count: 2 }], recent: [{ event_type: "collection_explored", created_at: "2026-02-12T00:00:00Z" }, { event_type: "journal_read", created_at: "2026-02-10T00:00:00Z" }], points_awarded: 0, loyalty_effect: false } };
  function json(data, status) { return new Response(JSON.stringify({ data: data }), { status: status || 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }); }
  function denied() { return json({ error: "Preview mode: live account, order, and payment actions are disabled." }, 403); }
  window.MAISON_PREVIEW_DEMO = true;
  try { sessionStorage.setItem(sessionKey, token); } catch (_) {}
  var nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var raw = typeof input === "string" ? input : input && input.url;
    var url;
    try { url = new URL(raw, location.href); } catch (_) { return nativeFetch(input, init); }
    if (url.hostname !== API_HOST) return nativeFetch(input, init);
    var path = url.pathname, method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (path === "/customer/me" && method === "GET") return Promise.resolve(json({ customer: customer }));
    if (path === "/customer/orders" && method === "GET") return Promise.resolve(json({ orders: orders }));
    if (path === "/customer/reviews/eligible" && method === "GET") return Promise.resolve(json({ eligible: [] }));
    if (path === "/customer/reviews" && method === "GET") return Promise.resolve(json({ reviews: [] }));
    if (path === "/customer/passport" && method === "GET") return Promise.resolve(json({ passport: passport }));
    if (path === "/customer/achievements" && method === "GET") return Promise.resolve(json(achievements));
    if (path === "/customer/growth" && method === "GET") return Promise.resolve(json(growth));
    if (path === "/customer/discovery-passport" && method === "GET") return Promise.resolve(json(discovery));
    if (path === "/customer/growth-profile" && method === "GET") return Promise.resolve(json(profile));
    if (path === "/customer/leaderboard" && method === "GET") return Promise.resolve(json({ leaderboard: profile.leaderboard_opt_in ? [{ rank: 1, alias: profile.display_alias || "MaisonGuest", points: 24 }] : [] }));
    if (path === "/customer/growth-profile" && method === "PATCH") {
      try { profile = Object.assign({}, profile, JSON.parse((init && init.body) || "{}")); } catch (_) {}
      return Promise.resolve(json(Object.assign({ ok: true }, profile)));
    }
    if (path === "/customer/discovery-passport/events" && method === "POST") return Promise.resolve(json({ ok: true, points_awarded: 0, loyalty_effect: false }));
    if (path === "/customer/style-mirror" && method === "GET") return Promise.resolve(json({ profile: styleMirror, privacy: "Demo preferences are local to this preview." }));
    if (path === "/customer/style-mirror" && method === "PATCH") {
      var styleBody = {}; try { styleBody = JSON.parse((init && init.body) || "{}"); } catch (_) {}
      styleMirror = Object.assign({}, styleMirror, styleBody, {
        preferred_categories: Array.isArray(styleBody.preferred_categories) ? styleBody.preferred_categories : styleMirror.preferred_categories,
        preferred_colours: Array.isArray(styleBody.preferred_colours) ? styleBody.preferred_colours : styleMirror.preferred_colours,
        usual_sizes: styleBody.usual_sizes || styleMirror.usual_sizes,
        budget: { min_minor: styleBody.budget_min_minor, max_minor: styleBody.budget_max_minor, currency: styleBody.currency || styleMirror.budget.currency }
      });
      try { sessionStorage.setItem("maisonPreviewStyleMirror", JSON.stringify(styleMirror)); } catch (_) {}
      return Promise.resolve(json({ ok: true, notice: "Your preferences have been saved for this preview session.", profile: styleMirror }));
    }
    if (path === "/customer/wardrobe-architect" && method === "GET") {
      var wardrobeCategory = url.searchParams.get("category") || "apparel";
      var wardrobeProducts = {
        apparel: [
          { product_key: "demo-aurelian", name: "The Aurelian — Recycled Hoodie" },
          { product_key: "demo-chromatique", name: "The Chromatique — Oversized Tee" }
        ],
        accessories: [
          { product_key: "demo-vesper", name: "The Vesper — Signature Carryall" },
          { product_key: "demo-folio", name: "The Folio — Protective Sleeve" },
          { product_key: "demo-ruelle", name: "The Ruelle — Ribbed Beanie" }
        ],
        home: [
          { product_key: "demo-serein", name: "The Serein — Embroidered Throw" },
          { product_key: "demo-stillpoint", name: "The Stillpoint — Ceramic Cup" }
        ],
        lifestyle: [
          { product_key: "demo-passage", name: "The Passage — Travel Vessel" },
          { product_key: "demo-meridian", name: "The Meridian — Circular Desk Mat" }
        ]
      };
      return Promise.resolve(json({ wardrobe: { category: wardrobeCategory, products: wardrobeProducts[wardrobeCategory] || wardrobeProducts.apparel, basis: "preview_demo_catalogue", note: "Preview edit shaped by your selected category and saved Style Mirror preferences. Examples only; no live stock or availability is implied." } }));
    }
    if (path === "/customer/concierge/ask" && method === "POST") {
      var askBody = {}; try { askBody = JSON.parse((init && init.body) || "{}"); } catch (_) {}
      var promptText = String(askBody.message || "").toLowerCase();
      var categories = Array.isArray(styleMirror.preferred_categories) ? styleMirror.preferred_categories : [];
      var category = /blanket|mug|home|living/.test(promptText) ? "home" : /bag|case|sleeve|beanie|accessor/.test(promptText) ? "accessories" : /travel|desk|lifestyle/.test(promptText) ? "lifestyle" : categories[0] || "apparel";
      var picks = {
        apparel: [{ product_key: "demo-aurelian", product_name: "The Aurelian — Recycled Hoodie" }, { product_key: "demo-chromatique", product_name: "The Chromatique — Oversized Tee" }],
        accessories: [{ product_key: "demo-vesper", product_name: "The Vesper — Signature Carryall" }, { product_key: "demo-folio", product_name: "The Folio — Protective Sleeve" }],
        home: [{ product_key: "demo-serein", product_name: "The Serein — Embroidered Throw" }, { product_key: "demo-stillpoint", product_name: "The Stillpoint — Ceramic Cup" }],
        lifestyle: [{ product_key: "demo-passage", product_name: "The Passage — Travel Vessel" }, { product_key: "demo-meridian", product_name: "The Meridian — Circular Desk Mat" }]
      }[category];
      var palette = Array.isArray(styleMirror.preferred_colours) && styleMirror.preferred_colours.length ? styleMirror.preferred_colours.join(" and ") : "a versatile palette";
      var notes = String(styleMirror.style_notes || "").trim();
      var answer = "I’ve used your saved interests in " + (categories.length ? categories.join(" and ") : category) + " and your preference for " + palette + " to shape this starting edit. " + (notes ? "Your style note — “" + notes.slice(0, 120) + "” — is part of this preview demonstration too. " : "") + "These are catalogue examples to help you explore, not a live stock or fit guarantee.";
      if (askBody.request_type === "gift_advice") answer = "For a thoughtful gift, I’d start with these pieces from " + category + ". " + answer;
      if (askBody.request_type === "styling") answer = "For a personal styling starting point, " + answer;
      return Promise.resolve(json({ answer: answer, recommendations: picks, follow_up_question: "Would you like a quieter, more understated direction or a more expressive statement?", request_type: askBody.request_type || "product_advice", products_considered: 22, basis: "preview_demo_catalogue" }));
    }
    if (path === "/customer/concierge/history" && method === "DELETE") return Promise.resolve(json({ ok: true, cleared: true }));
    if (path === "/customer/logout" && method === "POST") return Promise.resolve(json({ logged_out: true }));
    return Promise.resolve(denied());
  };
  document.addEventListener("DOMContentLoaded", function () {
    var style = document.createElement("style");
    style.textContent = ".maison-preview-ribbon{position:sticky;top:0;z-index:99999;padding:9px 14px;text-align:center;background:#c5a059;color:#111;font:700 10px/1.4 Montserrat,Arial,sans-serif;letter-spacing:.13em;text-transform:uppercase}";
    document.head.appendChild(style);
    var ribbon = document.createElement("div");
    ribbon.className = "maison-preview-ribbon";
    ribbon.textContent = "Private preview · Demo data only · Live account, orders and payments are disabled";
    document.body.prepend(ribbon);
    if (location.pathname.endsWith("/checkout.html")) {
      var pay = document.getElementById("pay-button");
      if (pay) { pay.disabled = true; pay.textContent = "Payment disabled in preview"; }
      var form = document.getElementById("checkout-form");
      if (form) form.addEventListener("submit", function (event) { event.preventDefault(); window.alert("Checkout is disabled in this private preview. No order or payment can be placed."); });
    }
  });
})();