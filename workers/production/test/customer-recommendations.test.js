import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker.js";

const origin = "https://maisontenacious.com";

function adminDb() {
  const statements = [];
  return {
    statements,
    prepare(sql) {
      return {
        bind(...params) {
          return {
            first: async () => {
              if (sql.includes("SELECT id FROM customers WHERE id=?")) return { id: "customer-1" };
              if (sql.includes("SELECT product_key FROM product_pricing WHERE product_key=?")) return { product_key: "1" };
              return null;
            },
            all: async () => ({ results: [] }),
            run: async () => {
              statements.push({ sql, params });
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
}

test("an admin can add a product recommendation to a customer-only record", async () => {
  const DB = adminDb();
  const response = await worker.fetch(new Request(origin + "/admin/customers/customer-1/recommendations", {
    method: "POST",
    headers: {
      Origin: origin,
      Authorization: "Bearer admin-test-secret",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ product_key: "1", reason: "Selected after a customer styling conversation." }),
  }), { DB, ADMIN_API_TOKEN: "admin-test-secret" });
  const body = await response.json();
  assert.equal(response.status, 201);
  assert.equal(body.recommendation.source, "admin");
  assert.equal(body.recommendation.product_key, "1");
  assert.equal(body.recommendation.reason, "Selected after a customer styling conversation.");
  assert.equal(DB.statements.some(x => x.sql.includes("INSERT INTO customer_recommendations")), true);
});
