(function () {
  "use strict";

  const productKey = document.body && document.body.dataset.productKey;
  const liveApiEnabled = window.__TENACIOUS_ENABLE_MAISON_API__ === true || ["maisontenacious.com", "www.maisontenacious.com"].includes(window.location.hostname);
  if (!liveApiEnabled) return;
  const API = "https://tenacious-payments.hildaocran3.workers.dev";
  if (!productKey || !/^[0-9]{1,12}$/.test(productKey)) return;

  const translate = key => window.t ? window.t(key) : key;
  const host = document.createElement("section");
  host.className = "customer-reviews";
  host.setAttribute("aria-live", "polite");

  const style = document.createElement("style");
  style.textContent = [
    ".customer-reviews{margin:42px 0 24px;padding:26px;border:1px solid #343434;background:#101010;color:#f5f1e8}",
    ".customer-reviews h2{font:400 28px Georgia,serif;margin:0 0 12px}",
    ".customer-reviews-summary{color:#c5a059;font-size:13px;margin:0 0 20px}",
    ".customer-review-card{padding:16px 0;border-top:1px solid #333}",
    ".customer-review-card h3{font:600 15px Arial,sans-serif;margin:0 0 8px}",
    ".customer-review-card p{color:#c9c5bd;font-size:13px;line-height:1.8;white-space:pre-wrap;margin:8px 0}",
    ".customer-review-verified{display:inline-block;color:#c5a059;font-size:10px;letter-spacing:1px;text-transform:uppercase}",
    ".customer-review-rating{color:#c5a059;font-size:13px}",
    "@media(max-width:600px){.customer-reviews{padding:18px;margin-top:28px}}"
  ].join("");
  document.head.appendChild(style);

  const heading = document.createElement("h2");
  heading.textContent = translate("Customer reviews");
  const summary = document.createElement("p");
  summary.className = "customer-reviews-summary";
  const list = document.createElement("div");
  host.append(heading, summary, list);

  const page = document.querySelector(".product-page") || document.querySelector("main") || document.body;
  page.appendChild(host);

  fetch(API + "/products/" + encodeURIComponent(productKey) + "/reviews", {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store"
  }).then(response => {
    if (!response.ok) throw new Error("reviews_unavailable");
    return response.json();
  }).then(data => {
    const reviews = Array.isArray(data.reviews) ? data.reviews : [];
    const count = Number(data.summary && data.summary.review_count || 0);
    const average = Number(data.summary && data.summary.average_rating || 0);
    if (!count || !reviews.length) {
      summary.textContent = translate("No approved reviews yet.");
      return;
    }
    summary.textContent = translate("Average rating") + ": " + average.toFixed(1) + "/5 · " + count;
    reviews.forEach(review => {
      const card = document.createElement("article");
      card.className = "customer-review-card";
      const title = document.createElement("h3");
      title.textContent = review.title || translate("Verified purchase");
      const rating = document.createElement("div");
      rating.className = "customer-review-rating";
      rating.textContent = "★".repeat(Math.max(1, Math.min(5, Number(review.rating) || 0))) + " " + String(review.rating) + "/5";
      const body = document.createElement("p");
      body.textContent = String(review.body || "");
      const verified = document.createElement("span");
      verified.className = "customer-review-verified";
      verified.textContent = translate("Verified purchase");
      card.append(title, rating, body, verified);
      list.appendChild(card);
    });
  }).catch(() => {
    summary.textContent = translate("Reviews are temporarily unavailable.");
  });
})();
