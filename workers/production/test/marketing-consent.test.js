import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const checkout = await readFile(new URL("../../../checkout.html", import.meta.url), "utf8");
const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/0006_customer_marketing_consent.sql", import.meta.url), "utf8");

test("checkout marketing consent is optional and unchecked by default", () => {
  assert.match(checkout, /id="marketing-opt-in"[^>]*type="checkbox"/);
  assert.doesNotMatch(checkout.match(/<input id="marketing-opt-in"[^>]*>/)?.[0] || "", /\bchecked\b/i);
  assert.doesNotMatch(checkout.match(/<input id="marketing-opt-in"[^>]*>/)?.[0] || "", /\brequired\b/i);
  assert.match(checkout, /Optional\. You can unsubscribe at any time\./);
  assert.match(checkout, /marketing_opt_in: document\.getElementById\("marketing-opt-in"\)\.checked/);
});

test("worker records only explicit boolean checkout opt-in", () => {
  assert.match(worker, /typeof body\.marketing_opt_in !== 'boolean'/);
  assert.match(worker, /if \(body\.marketing_opt_in === true\)/);
  assert.match(worker, /UPDATE customers SET subscribed_updates = 1/);
  assert.match(worker, /customer_marketing_consent_events/);
  assert.match(worker, /'subscribed', 'checkout'/);
  assert.doesNotMatch(worker, /if \(body\.marketing_opt_in !== false\)/);
});

test("consent migration is additive and preserves event details", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS customer_marketing_consent_events/);
  assert.match(migration, /consent_status IN \('subscribed', 'unsubscribed'\)/);
  assert.match(migration, /consent_text TEXT/);
  assert.match(migration, /consent_version TEXT/);
  assert.match(migration, /REFERENCES customers\(id\) ON DELETE CASCADE/);
});
