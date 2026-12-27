import test from "node:test";
import assert from "node:assert/strict";
import { normalizeShippingRates } from "../workers/payments/shipping-options.js";

test("returns Standard first and Express only when Printful supplies valid USD live rates", () => {
  const options = normalizeShippingRates([
    { id: "EXPRESS", rate: "24.50", currency: "USD" },
    { id: "STANDARD", rate: "8.25", currency: "USD" },
    { id: "ECONOMY", rate: "4.00", currency: "USD" }
  ], 12);
  assert.deepEqual(options.map(option => option.method), ["STANDARD", "EXPRESS"]);
  assert.equal(options[0].shipping_usd_minor, 825);
  assert.equal(options[0].shipping_minor, 9900);
  assert.equal(options[1].shipping_usd_minor, 2450);
  assert.equal(options[1].shipping_minor, 29400);
});

test("omits Express when no valid Express rate is returned", () => {
  const options = normalizeShippingRates([
    { id: "STANDARD", rate: "9.00", currency: "USD" },
    { id: "EXPRESS", rate: "0", currency: "EUR" },
    { id: "EXPRESS", rate: "-2", currency: "USD" }
  ], 10);
  assert.deepEqual(options.map(option => option.method), ["STANDARD"]);
});

test("rejects malformed, negative, unsupported and duplicate rates", () => {
  const options = normalizeShippingRates([
    { id: "STANDARD", rate: "6.00", currency: "USD" },
    { id: "STANDARD", rate: "7.00", currency: "USD" },
    { id: "EXPRESS", rate: "NaN", currency: "USD" },
    { id: "ECONOMY", rate: "1.00", currency: "USD" },
    null
  ], 11);
  assert.equal(options.length, 1);
  assert.equal(options[0].shipping_usd_minor, 600);
});

test("returns no selectable options when the exchange rate is invalid", () => {
  assert.deepEqual(normalizeShippingRates([{ id: "STANDARD", rate: "5", currency: "USD" }], 0), []);
});
