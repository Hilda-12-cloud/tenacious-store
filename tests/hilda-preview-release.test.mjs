import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("Hilda preview and local demo use the approved single Maison doorway", () => {
  const worker = read("workers/hilda-preview/index.js");
  const client = read("hilda.js");
  const demo = read("maison-preview-demo.js");
  for (const source of [worker, client, demo]) {
    for (const retired of ["Winter Silk", "Two-Moon Night", "Phoenix Room", "four rooms"]) {
      assert.ok(!source.includes(retired), `retired House concept remains: ${retired}`);
    }
  }
  assert.match(worker, /No address\. It finds you\./);
  assert.match(client, /No address\. It finds you\./);
});

test("Hilda preview supports exactly the six currently published website locales", () => {
  const worker = read("workers/hilda-preview/index.js");
  assert.match(worker, /const LANGS=new Set\(\["en","fr","es","pt","ar","de"\]\)/);
  assert.doesNotMatch(worker, /nl = Dutch|Dutch: clear, natural/);
});

test("Hilda preview catalogue uses the approved Maison names without supplier-facing names", () => {
  const worker = read("workers/hilda-preview/index.js");
  for (const name of [
    "The Serein — Embroidered Throw",
    "The Folio — Protective Sleeve",
    "The Aurelian — Recycled Hoodie",
    "The Vesper — Signature Carryall",
    "The Passage — Travel Vessel",
    "The Stillpoint — Ceramic Cup"
  ]) assert.ok(worker.includes(name), `missing Maison display name: ${name}`);
  for (const supplierName of ["Laptop Sleeve", "All-Over Print Large Tote Bag", "Embroidered Premium Sherpa Blanket"]) {
    assert.ok(!worker.includes(supplierName), `supplier name exposed to customers: ${supplierName}`);
  }
});

test("Hilda preview explains Standard default and live-rate-only Express", () => {
  const worker = read("workers/hilda-preview/index.js");
  assert.match(worker, /Standard remains the default delivery method/);
  assert.match(worker, /valid live rate for the exact products, quantities and delivery address/);
  assert.match(worker, /If Express is not displayed, it is not available for that order and address/);
});
