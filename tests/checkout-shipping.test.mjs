import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("checkout keeps Standard as default and only renders live server-returned shipping options", () => {
  const html = readFileSync(new URL("../checkout.html", import.meta.url), "utf8");
  assert.match(html, /let selectedShippingMethod = "STANDARD"/);
  assert.match(html, /renderShippingOptions\(quote\.shipping_options, selectedShippingMethod, formatAmount\)/);
  assert.match(html, /shipping_method: selectedShippingMethod/);
  assert.match(html, /if \(failedMethod === "EXPRESS"\) selectedShippingMethod = "STANDARD"/);
  assert.match(html, /Express delivery upgrade/);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(match => match[1])
    .find(source => source.includes("const PAYMENT_API"));
  assert.ok(inline, "checkout inline script exists");
  new Function(inline);
});
