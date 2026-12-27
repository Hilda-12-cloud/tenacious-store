import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

test("orders shipping-method migration preserves existing orders as Standard", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE orders (id TEXT PRIMARY KEY, order_ref TEXT NOT NULL);");
  db.exec(readFileSync(new URL("../migrations/20261227_add_orders_shipping_method.sql", import.meta.url), "utf8"));
  db.exec("INSERT INTO orders (id, order_ref) VALUES ('old-order', 'OLD-1');");
  const row = db.prepare("SELECT shipping_method FROM orders WHERE id = ?").get("old-order");
  assert.equal(row.shipping_method, "STANDARD");
  db.close();
});
