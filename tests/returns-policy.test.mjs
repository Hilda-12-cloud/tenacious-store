import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const localeCodes = ["en", "fr", "es", "tw", "pt", "ar", "de"];
const policyKeys = [
  "Before You Order: Returns & Exchanges",
  "Our pieces are made to order. We do not accept change-of-mind returns or exchanges for a customer-selected wrong size or colour, except where applicable law requires otherwise.",
  "If an item arrives damaged, defective, misprinted or incorrect, contact us within 30 days of delivery with your order number and clear photographs. Eligible claims may receive a reshipment or refund after review.",
  "Brazilian customers: special cancellation rights may apply.",
  "Returns, Refunds & Exchanges",
  "Our products are made to order. Change-of-mind returns and customer-selected size or colour exchanges are generally not accepted, except where applicable consumer law provides otherwise. For damaged, defective, misprinted or incorrect items, please contact us within 30 days of delivery with your order number and clear photographs.",
  "Read the full",
  "for eligibility, claim steps and legal exceptions.",
  "Made-to-order items are not eligible for change-of-mind, customer-selected size or colour returns or exchanges, except where applicable law requires otherwise.",
  "Damaged, defective, misprinted or incorrect items should be reported within 30 days.",
  "Read our Returns & Refunds Policy",
  "Choose your delivery speed",
  "Express delivery upgrade",
  "Standard delivery",
  "Optional upgrade — available for this order and address.",
  "Default delivery option.",
  "Express shipping quote received. Review the optional upgrade and total, then confirm to pay.",
  "Express",
  "Standard",
];

test("returns policy states made-to-order no-change-of-mind rule and Printful claim process", () => {
  const policy = read("return-policy.html");
  assert.match(policy, /Before You Order: Returns & Exchanges/);
  assert.match(policy, /customer-selected wrong size or colour/);
  assert.match(policy, /within 30 days of delivery/);
  assert.match(policy, /7 calendar days/);
  assert.match(policy, /id="section-brazil"/);
  assert.match(policy, /support@maisontenacious\.com/);
  assert.match(policy, /consumer rights/);
});

test("shipping policy and checkout link customers to full returns policy", () => {
  const shipping = read("shipping-policy.html");
  const checkout = read("checkout.html");
  assert.match(shipping, /href="return-policy\.html"/);
  assert.match(checkout, /href="return-policy\.html"/);
  assert.match(checkout, /Made-to-order items are not eligible/);
});

test("Hilda explains the returns policy without promising unapproved refunds", () => {
  const worker = read("workers/payments/index.js");
  assert.match(worker, /customer-selected wrong-size or wrong-colour exchanges are generally not accepted/);
  assert.match(worker, /7-calendar-day right-to-regret cancellation window/);
  assert.match(worker, /never promise approval, outcome or exact refund timing/);
});

test("new returns and checkout notices have non-empty translations in all published languages", () => {
  const english = JSON.parse(read("locales/en.json"));
  for (const code of localeCodes) {
    const locale = JSON.parse(read(`locales/${code}.json`));
    for (const key of policyKeys) {
      assert.equal(typeof locale[key], "string", `${code} missing: ${key}`);
      assert.ok(locale[key].trim(), `${code} empty: ${key}`);
      if (code !== "en") assert.notEqual(locale[key], key, `${code} untranslated: ${key}`);
      assert.deepEqual(
        [...(locale[key].matchAll(/\{([^}]+)\}/g))].map(match => match[1]).sort(),
        [...(key.matchAll(/\{([^}]+)\}/g))].map(match => match[1]).sort(),
        `${code} placeholder mismatch: ${key}`
      );
    }
  }
  assert.equal(english[policyKeys[0]], policyKeys[0]);
});
