import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("preview Hilda uses the isolated preview API and allows the current branch preview origin", () => {
  const client = read("hilda.js");
  const worker = read("workers/hilda-preview/index.js");
  assert.match(client, /https:\/\/tenacious-hilda-preview\.hildaocran3\.workers\.dev/);
  assert.doesNotMatch(client, /https:\/\/tenacious-hilda-ai\.hildaocran3\.workers\.dev/);
  assert.match(worker, /feature-checkout-shipping-de\.tenacious-store\.pages\.dev/);
  assert.match(worker, /const ORIGINS=new Set/);
});

test("Hilda preview knows live-rate Express rules and Printful restricted destinations", () => {
  const worker = read("workers/hilda-preview/index.js");
  assert.match(worker, /Standard remains the default delivery method/);
  assert.match(worker, /valid live rate for the exact products, quantities and delivery address/);
  assert.match(worker, /If Express is not displayed, it is not available for that order and address/);
  for (const destination of ["Belarus", "Cuba", "Ecuador", "Iran", "North Korea", "Russia", "Syria", "Venezuela", "Gaza Strip", "Crimea", "Donetsk", "Luhansk"]) {
    assert.ok(worker.includes(destination), `Hilda missing shipping restriction: ${destination}`);
  }
});

test("Hilda preview explains made-to-order returns and Brazil's seven-day exception", () => {
  const worker = read("workers/hilda-preview/index.js");
  assert.match(worker, /change of mind, customer-selected incorrect size or colour/);
  assert.match(worker, /within 30 days of delivery/);
  assert.match(worker, /7 calendar days from receipt for orders delivered in Brazil/);
  assert.match(worker, /Mandatory consumer rights in every destination remain unaffected/);
});
