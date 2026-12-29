import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("production Hilda candidate uses the approved single-door House and current Maison journeys", () => {
  const worker = read("workers/hilda-production/index.js");
  assert.match(worker, /No address\. It finds you\./);
  assert.match(worker, /Maison Living/);
  assert.match(worker, /Pairing Atelier/);
  assert.match(worker, /Maison Passport/);
  for (const retired of ["Winter Silk", "Two-Moon Night", "Phoenix Room", "four rooms"]) {
    assert.ok(!worker.includes(retired), `retired House concept remains: ${retired}`);
  }
});

test("production Hilda candidate supports exactly the six currently published website languages", () => {
  const worker = read("workers/hilda-production/index.js");
  assert.match(worker, /const LANGS=new Set\(\["en","fr","es","pt","ar","de"\]\)/);
  assert.doesNotMatch(worker, /nl = Dutch|Dutch: clear, natural/);
});

test("production Hilda catalogue uses Maison names and retains the existing product-page routes", () => {
  const worker = read("workers/hilda-production/index.js");
  for (const name of [
    "The Serein — Embroidered Throw",
    "The Folio — Protective Sleeve",
    "The Aurelian — Recycled Hoodie",
    "The Vesper — Signature Carryall",
    "The Passage — Travel Vessel",
    "The Stillpoint — Ceramic Cup"
  ]) assert.ok(worker.includes(name), `missing Maison display name: ${name}`);
  for (const supplierName of ["Laptop Sleeve", "All-Over Print Large Tote Bag", "Embroidered Premium Sherpa Blanket"]) {
    assert.ok(!worker.includes(supplierName), `supplier-facing name remains: ${supplierName}`);
  }
  assert.match(worker, /laptop-sleeve\.html/);
});

test("production Hilda gives accurate live-rate-only Express guidance", () => {
  const worker = read("workers/hilda-production/index.js");
  assert.match(worker, /Standard remains the default delivery method/);
  assert.match(worker, /valid live rate for the exact products, quantities and delivery address/);
  assert.match(worker, /If Express is not displayed, it is unavailable for that order and address/);
});

test("production Hilda keeps customer support email-only", () => {
  const worker = read("workers/hilda-production/index.js");
  assert.match(worker, /support@maisontenacious\.com/);
  assert.match(worker, /CONTACT POLICY IS MANDATORY/);
});
