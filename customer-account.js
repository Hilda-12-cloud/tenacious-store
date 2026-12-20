(function () {
  "use strict";

  const API = "https://tenacious-payments.hildaocran3.workers.dev";
  const SESSION_KEY = "tenaciousCustomerSession";
  const authCard = document.getElementById("auth-card");
  const dashboard = document.getElementById("dashboard");
  const requestForm = document.getElementById("request-form");
  const verifyForm = document.getElementById("verify-form");
  const emailInput = document.getElementById("email");
  const codeInput = document.getElementById("code");
  const sendButton = document.getElementById("send-code");
  const verifyButton = document.getElementById("verify-code");
  const resendButton = document.getElementById("resend-code");
  const authStatus = document.getElementById("auth-status");
  const dashboardStatus = document.getElementById("dashboard-status");
  const content = document.getElementById("account-content");
  let resendTimer = null;
  let cooldownUntil = 0;
  let customer = null;
  let orders = [];
  let ordersError = "";
  let growthLoaded = false;
  let growthLoading = false;
  let growthError = "";
  let growthData = null;
  let passportData = null;
  let achievementsData = null;
  let growthProfile = null;
  let leaderboardData = null;

  function setStatus(element, message, kind) {
    element.textContent = message || "";
    element.className = "status" + (kind ? " " + kind : "");
  }

  async function readResponse(response) {
    let body;
    try {
      body = await response.json();
    } catch {
      body = {};
    }
    if (!response.ok) {
      const error = new Error(
        body.error || body.message || (response.status === 429
          ? "Please wait before requesting another code."
          : "The request could not be completed.")
      );
      error.status = response.status;
      error.retryAfter = Number(body.retry_after || body.retryAfter || body.cooldown_seconds || body.cooldownSeconds);
      throw error;
    }
    return body;
  }

  function payloadData(body) {
    return body && body.data && typeof body.data === "object" ? body.data : body;
  }

  async function api(path, options) {
    const response = await fetch(API + path, options);
    return readResponse(response);
  }

  function startCooldown(seconds) {
    window.clearInterval(resendTimer);
    let remaining = Math.max(1, Math.ceil(seconds || 60));
    cooldownUntil = Date.now() + remaining * 1000;
    resendButton.disabled = true;
    sendButton.disabled = true;
    const update = function () {
      resendButton.textContent = "Resend code in " + remaining + "s";
      if (remaining <= 0) {
        window.clearInterval(resendTimer);
        cooldownUntil = 0;
        resendButton.textContent = "Resend code";
        resendButton.disabled = false;
        sendButton.disabled = false;
        return;
      }
      remaining -= 1;
    };
    update();
    resendTimer = window.setInterval(update, 1000);
  }

  function getToken(data) {
    const candidates = [data, data && data.session, data && data.customer_session];
    for (const candidate of candidates) {
      if (!candidate || typeof candidate !== "object") continue;
      const token = candidate.session_token || candidate.sessionToken || candidate.token;
      if (typeof token === "string" && token.trim()) return token.trim();
    }
    return "";
  }

  function field(object, keys) {
    for (const key of keys) {
      if (object && object[key] !== undefined && object[key] !== null && object[key] !== "") return object[key];
    }
    return null;
  }

  function displayValue(value) {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "boolean") return value ? "Subscribed" : "Not subscribed";
    return String(value);
  }

  function dateValue(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
  }

  function customerName(value) {
    return field(value, ["name", "full_name", "fullName"]) ||
      [value && value.first_name, value && value.last_name].filter(Boolean).join(" ") ||
      "Welcome";
  }

  function orderCollection(body) {
    const data = payloadData(body);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.orders)) return data.orders;
    if (data && data.result && Array.isArray(data.result.orders)) return data.result.orders;
    return null;
  }

  function formatMoney(order, keys) {
    let raw = null;
    let minor = false;
    for (const key of keys) {
      if (order && order[key] !== undefined && order[key] !== null && order[key] !== "") {
        raw = order[key];
        minor = key.endsWith("_minor") || key.endsWith("_cents");
        break;
      }
    }
    if (raw === null) return "—";
    const amount = Number(raw);
    if (!Number.isFinite(amount)) return String(raw);
    const value = minor ? amount / 100 : amount;
    const currency = field(order, ["currency", "currency_code"]);
    if (currency && /^[A-Z]{3}$/.test(String(currency).toUpperCase())) {
      try {
        return new Intl.NumberFormat(undefined, { style: "currency", currency: String(currency).toUpperCase() }).format(value);
      } catch {
        return value.toFixed(2) + " " + currency;
      }
    }
    return currency ? value.toFixed(2) + " " + currency : value.toFixed(2);
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function addInfo(host, label, value) {
    const item = makeElement("div", "info-item");
    item.append(makeElement("span", "", label), makeElement("strong", "", displayValue(value)));
    host.appendChild(item);
  }

  function makeMetric(host, label, value) {
    const item = makeElement("div", "metric");
    item.append(makeElement("span", "", label), makeElement("strong", "", displayValue(value)));
    host.appendChild(item);
  }

  function orderField(host, label, value) {
    const item = document.createElement("div");
    item.append(makeElement("span", "", label), makeElement("strong", "", displayValue(value)));
    host.appendChild(item);
  }

  function createOrderCard(order) {
    const card = makeElement("article", "order-card");
    const top = makeElement("div", "order-top");
    top.appendChild(makeElement("span", "order-ref", field(order, ["order_reference", "reference", "order_ref", "order_number", "id"]) || "Order"));
    const status = field(order, ["status", "payment_status", "order_status"]);
    if (status) top.appendChild(makeElement("span", "pill", status));
    card.appendChild(top);

    const fields = makeElement("div", "order-fields");
    orderField(fields, "Order date", dateValue(field(order, ["order_date", "created_at", "date"])));
    orderField(fields, "Subtotal", formatMoney(order, ["subtotal", "subtotal_amount", "subtotal_minor", "subtotal_amount_minor", "subtotal_cents"]));
    orderField(fields, "Discount", formatMoney(order, ["discount", "discount_amount", "discount_minor", "discount_amount_minor", "discount_cents"]));
    orderField(fields, "Shipping", formatMoney(order, ["shipping", "shipping_amount", "shipping_minor", "shipping_amount_minor", "shipping_cents"]));
    orderField(fields, "Total", formatMoney(order, ["total", "total_amount", "total_minor", "total_amount_minor", "total_cents", "amount"]));
    orderField(fields, "Currency", field(order, ["currency", "currency_code"]));
    card.appendChild(fields);

    const trackingValues = [
      ["Carrier", field(order, ["carrier", "shipping_carrier"])],
      ["Tracking number", field(order, ["tracking_number", "trackingNumber", "tracking_code"])],
      ["Shipment status", field(order, ["shipment_status", "fulfillment_status"])],
      ["Delivery date", field(order, ["delivery_date", "delivered_at"])]
    ].filter(entry => entry[1] !== null);
    const trackingUrl = field(order, ["tracking_url", "tracking_link", "trackingUrl"]);
    if (trackingValues.length || trackingUrl) {
      const shipment = makeElement("div", "shipment");
      trackingValues.forEach(entry => {
        const part = makeElement("span", "", entry[0] + ": " + displayValue(entry[1]));
        shipment.appendChild(part);
      });
      if (trackingUrl) {
        try {
          const url = new URL(String(trackingUrl));
          if (url.protocol === "https:" || url.protocol === "http:") {
            const link = makeElement("a", "", "Track shipment");
            link.href = url.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            shipment.appendChild(link);
          }
        } catch {
          // Ignore malformed tracking URLs returned by the API.
        }
      }
      card.appendChild(shipment);
    }
    return card;
  }

  function renderOrders(host, list, emptyTitle, emptyText) {
    if (!list.length) {
      const empty = makeElement("div", "empty");
      empty.append(makeElement("strong", "", emptyTitle), makeElement("span", "", emptyText));
      host.appendChild(empty);
      return;
    }
    const listHost = makeElement("div", "order-list");
    list.forEach(order => listHost.appendChild(createOrderCard(order)));
    host.appendChild(listHost);
  }


  async function loadGrowth(token) {
    growthLoading = true;
    growthError = "";
    const endpoints = [
      ["/customer/growth", "growthData"],
      ["/customer/achievements", "achievementsData"],
      ["/customer/passport", "passportData"],
      ["/customer/growth-profile", "growthProfile"],
      ["/customer/leaderboard", "leaderboardData"]
    ];
    const results = await Promise.allSettled(endpoints.map(entry =>
      api(entry[0], { headers: { Authorization: "Bearer " + token } })
    ));
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        const data = payloadData(result.value);
        if (endpoints[index][1] === "growthData") growthData = data;
        if (endpoints[index][1] === "achievementsData") achievementsData = data;
        if (endpoints[index][1] === "passportData") passportData = data && data.passport ? data.passport : data;
        if (endpoints[index][1] === "growthProfile") growthProfile = data;
        if (endpoints[index][1] === "leaderboardData") leaderboardData = data;
      } else {
        growthError = growthError || (result.reason && result.reason.message) || "Some growth information could not be loaded.";
      }
    });
    growthLoaded = true;
    growthLoading = false;
  }

  function growthProgress(host, current, target) {
    const value = Math.max(0, Number(current) || 0);
    const goal = Math.max(1, Number(target) || 1);
    const bar = makeElement("div", "growth-progress");
    const fill = makeElement("span");
    fill.style.width = Math.min(100, value / goal * 100) + "%";
    bar.appendChild(fill);
    host.appendChild(bar);
  }

  function renderGrowthView() {
    const panel = makeElement("section", "panel");
    const heading = makeElement("div");
    heading.append(makeElement("p", "eyebrow", "The Maison journey"), makeElement("h2", "", "Growth & Maison Passport"));
    heading.appendChild(makeElement("p", "muted", "A record of your verified milestones, growth points and achievements."));
    panel.appendChild(heading);
    if (growthLoading || !growthLoaded) {
      panel.appendChild(makeElement("div", "growth-empty", "Loading your growth record…"));
      content.appendChild(panel);
      return;
    }

    const points = Math.max(0, Number(growthData && growthData.points) || Number(passportData && passportData.growth_points) || 0);
    const badges = growthData && Array.isArray(growthData.badges) ? growthData.badges : [];
    const achievements = achievementsData && Array.isArray(achievementsData.achievements) ? achievementsData.achievements : [];
    const grid = makeElement("div", "growth-grid");

    const pointsCard = makeElement("section", "growth-card");
    pointsCard.append(makeElement("p", "growth-caption", "Your growth balance"), makeElement("div", "growth-number", points.toLocaleString()), makeElement("p", "growth-muted", "Points come from eligible, verified activity. Reversed orders do not retain points."));
    const thresholds = makeElement("div", "growth-list");
    [[10,"Rising Spirit"],[20,"Steadfast Spirit"],[50,"Tenacious Spirit"]].forEach(item => {
      const badge = badges.find(b => b.badge_key === "growth_" + item[0]);
      const row = makeElement("div", "growth-row");
      row.append(makeElement("span", "", item[1]), makeElement("strong", "", badge && badge.status === "active" ? "Unlocked" : points >= item[0] ? "Pending sync" : points + " / " + item[0]));
      thresholds.appendChild(row);
      if (!badge || badge.status !== "active") growthProgress(thresholds, points, item[0]);
    });
    pointsCard.appendChild(thresholds);
    grid.appendChild(pointsCard);

    const achievementsCard = makeElement("section", "growth-card");
    achievementsCard.appendChild(makeElement("h3", "", "Achievement gallery"));
    achievementsCard.appendChild(makeElement("p", "growth-muted", achievementsData && achievementsData.summary
      ? achievementsData.summary.earned + " earned · " + achievementsData.summary.available + " available"
      : "Your milestones and achievements."));
    if (!achievements.length) {
      achievementsCard.appendChild(makeElement("div", "growth-empty", "Achievement details are not available yet."));
    } else {
      const list = makeElement("div", "growth-list");
      achievements.forEach(item => {
        const row = makeElement("div", "growth-row");
        const detail = makeElement("div");
        detail.append(makeElement("strong", "", item.title || item.key), makeElement("div", "growth-muted", item.description || ""));
        row.append(detail, makeElement("span", "growth-status", item.status === "earned" ? "Earned" : item.status === "reversed" ? "Reversed" : "In progress"));
        list.appendChild(row);
        if (item.status !== "earned" && item.status !== "reversed") growthProgress(list, item.progress, item.target);
      });
      achievementsCard.appendChild(list);
    }
    grid.appendChild(achievementsCard);

    const passportCard = makeElement("section", "growth-card");
    passportCard.appendChild(makeElement("h3", "", "Maison Passport"));
    if (passportData) {
      passportCard.appendChild(makeElement("div", "passport-number", passportData.number || "Maison Member"));
      passportCard.appendChild(makeElement("p", "growth-muted", "Your personal record of Maison milestones."));
      const stats = makeElement("div", "growth-list");
      [["Member since", dateValue(passportData.member_since)],["Account tier", passportData.account_tier || "Standard"],["Paid purchases", passportData.paid_purchases],["Gifts sent", passportData.gifts_sent],["Gifts received", passportData.gifts_received]].forEach(item => {
        const row = makeElement("div", "growth-row");
        row.append(makeElement("span", "", item[0]), makeElement("strong", "", displayValue(item[1])));
        stats.appendChild(row);
      });
      passportCard.appendChild(stats);
      if (Array.isArray(passportData.milestones)) {
        const milestones = makeElement("div", "growth-list");
        passportData.milestones.forEach(item => {
          const row = makeElement("div", "growth-row");
          row.append(makeElement("span", "", item.label), makeElement("strong", "", item.achieved ? "Recorded" : "To come"));
          milestones.appendChild(row);
        });
        passportCard.appendChild(milestones);
      }
    } else passportCard.appendChild(makeElement("div", "growth-empty", "Your Maison Passport could not be loaded."));
    grid.appendChild(passportCard);

    const leaderboardCard = makeElement("section", "growth-card");
    leaderboardCard.appendChild(makeElement("h3", "", "Growth leaderboard"));
    leaderboardCard.appendChild(makeElement("p", "growth-muted", "Only members who opt in appear here. Your email and customer account details are never displayed."));
    const form = makeElement("form", "growth-form");
    const aliasLabel = makeElement("label", "", "Public display alias");
    const aliasInput = makeElement("input");
    aliasInput.type = "text"; aliasInput.name = "display_alias"; aliasInput.maxLength = 24; aliasInput.minLength = 2;
    aliasInput.placeholder = "Choose a display name";
    aliasInput.value = growthProfile && growthProfile.display_alias || "";
    aliasLabel.appendChild(aliasInput);
    const optLabel = makeElement("label", "growth-check");
    const optInput = makeElement("input");
    optInput.type = "checkbox"; optInput.name = "leaderboard_opt_in";
    optInput.checked = !!(growthProfile && Number(growthProfile.leaderboard_opt_in) === 1);
    optLabel.append(optInput, document.createTextNode("Show my alias and growth points on the leaderboard"));
    const save = makeElement("button", "button growth-save", "Save leaderboard settings");
    save.type = "submit";
    const formStatus = makeElement("p", "growth-muted");
    formStatus.setAttribute("role", "status");
    form.append(aliasLabel, optLabel, save, formStatus);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const alias = aliasInput.value.trim();
      if (optInput.checked && (alias.length < 2 || alias.length > 24)) {
        formStatus.textContent = "Enter a display alias between 2 and 24 characters before joining.";
        return;
      }
      save.disabled = true;
      formStatus.textContent = "Saving your settings…";
      try {
        const token = sessionStorage.getItem(SESSION_KEY);
        const body = await api("/customer/growth-profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
          body: JSON.stringify({ display_alias: alias || null, leaderboard_opt_in: optInput.checked })
        });
        growthProfile = payloadData(body);
        const board = await api("/customer/leaderboard", { headers: { Authorization: "Bearer " + token } });
        leaderboardData = payloadData(board);
        formStatus.textContent = "Your leaderboard settings have been saved.";
        renderGrowthView();
      } catch (error) {
        formStatus.textContent = error.message || "Your settings could not be saved.";
        save.disabled = false;
      }
    });
    leaderboardCard.appendChild(form);
    const entries = leaderboardData && Array.isArray(leaderboardData.leaderboard) ? leaderboardData.leaderboard : [];
    if (entries.length) {
      const table = makeElement("table", "growth-table");
      const thead = document.createElement("thead"), header = document.createElement("tr");
      ["Rank","Member","Points"].forEach(label => header.appendChild(makeElement("th", "", label)));
      thead.appendChild(header); table.appendChild(thead);
      const tbody = document.createElement("tbody");
      entries.forEach(entry => {
        const row = document.createElement("tr");
        row.append(makeElement("td", "", "#" + entry.rank), makeElement("td", "", entry.alias), makeElement("td", "", Number(entry.points || 0).toLocaleString()));
        if (growthProfile && growthProfile.display_alias && entry.alias === growthProfile.display_alias && Number(growthProfile.leaderboard_opt_in) === 1) row.className = "your-rank";
        tbody.appendChild(row);
      });
      table.appendChild(tbody); leaderboardCard.appendChild(table);
    } else leaderboardCard.appendChild(makeElement("div", "growth-empty", "The leaderboard will appear here as participating members earn verified growth points."));
    grid.appendChild(leaderboardCard);

    panel.appendChild(grid);
    if (growthError) panel.appendChild(makeElement("p", "status error", growthError + " You can still use the sections that loaded."));
    content.appendChild(panel);
  }

  function renderView(view) {
    content.replaceChildren();
    document.querySelectorAll(".account-nav [role=tab]").forEach(tab => {
    tab.addEventListener("click", async function () {
      const view = tab.dataset.view;
      renderView(view);
      setStatus(dashboardStatus, "");
      if (view === "growth" && !growthLoaded && !growthLoading) {
        await loadGrowth(sessionStorage.getItem(SESSION_KEY));
        renderView("growth");
      }
    });
  });

  document.getElementById("logout").addEventListener("click", async function () {
    const token = sessionStorage.getItem(SESSION_KEY);
    this.disabled = true;
    setStatus(dashboardStatus, "Signing out…");
    try {
      if (token) {
        await api("/customer/logout", {
          method: "POST",
          headers: { Authorization: "Bearer " + token }
        });
      }
    } catch (error) {
      if (error.status !== 401 && error.status !== 403) {
        setStatus(dashboardStatus, error.message || "The sign-out request failed.", "error");
      }
    } finally {
      clearSession();
      verifyForm.hidden = true;
      setStatus(authStatus, "You have been signed out.", "success");
      this.disabled = false;
    }
  });

  const savedToken = sessionStorage.getItem(SESSION_KEY);
  if (savedToken) loadAccount(savedToken);
})();
