import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker.js";

const origin = "https://maisontenacious.com";
const bearer = "t".repeat(40);
const customer = {
  id: "customer-review-test",
  email: "reviewer@example.invalid",
  full_name: "Review Tester",
  phone: null,
  created_at: "2026-01-01T00:00:00.000Z",
  total_orders: 1,
  total_spent_minor: 10000,
  loyalty_tier: "Standard",
  subscribed_updates: 0,
  birthday: null,
};

function mockDb({ orderItem = null, prior = null, product = null, summary = null, reviews = [] } = {}) {
  const statements = [];
  return {
    statements,
    prepare(sql) {
      return {
        bind(...params) {
          return {
            first: async () => {
              if (sql.includes("FROM customer_sessions s JOIN customers c")) return customer;
              if (sql.includes("SELECT oi.id,oi.order_id,oi.product_key,o.order_ref")) return orderItem;
              if (sql.includes("SELECT id FROM product_reviews WHERE order_item_id")) return prior;
              if (sql.includes("SELECT product_key,product_name FROM product_pricing")) return product;
              if (sql.includes("SELECT COUNT(*) AS review_count")) return summary;
              return null;
            },
            all: async () => ({ results: reviews }),
            run: async () => {
              statements.push({ sql, params });
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
    batch: async () => ({ success: true }),
  };
}

test("a review cannot be submitted without a paid order item belonging to the customer", async () => {
  const DB = mockDb({ orderItem: null });
  const response = await worker.fetch(new Request(origin + "/customer/reviews", {
    method: "POST",
    headers: { Origin: origin, Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ order_item_id: "not-owned", rating: 5, body: "A sufficiently detailed review of this product." }),
  }), { DB });
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "verified_paid_purchase_required" });
  assert.equal(DB.statements.some(x => x.sql.includes("INSERT INTO product_reviews")), false);
});

test("a verified buyer can submit one pending review for a purchased item", async () => {
  const DB = mockDb({ orderItem: { id: "item-1", order_id: "order-1", product_key: "1", order_ref: "MT-TEST" } });
  const response = await worker.fetch(new Request(origin + "/customer/reviews", {
    method: "POST",
    headers: { Origin: origin, Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ order_item_id: "item-1", rating: 5, title: "Excellent", body: "The quality and finish exceeded my expectations." }),
  }), { DB });
  const body = await response.json();
  assert.equal(response.status, 201);
  assert.equal(body.status, "pending");
  assert.equal(body.verified_purchase, true);
  assert.equal(body.product_key, "1");
  assert.equal(DB.statements.some(x => x.sql.includes("INSERT INTO product_reviews") && x.sql.includes("'pending',1")), true);
});

test("a purchased order item cannot be reviewed twice", async () => {
  const DB = mockDb({
    orderItem: { id: "item-1", order_id: "order-1", product_key: "1", order_ref: "MT-TEST" },
    prior: { id: "review-existing" },
  });
  const response = await worker.fetch(new Request(origin + "/customer/reviews", {
    method: "POST",
    headers: { Origin: origin, Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ order_item_id: "item-1", rating: 4, body: "A sufficiently detailed review of this product." }),
  }), { DB });
  assert.equal(response.status, 409);
});

test("public product reviews expose only approved verified reviews", async () => {
  const DB = mockDb({
    product: { product_key: "1", product_name: "Sherpa Blanket" },
    summary: { review_count: 1, average_rating: 5 },
    reviews: [{ rating: 5, title: "Excellent", body: "Beautiful finish and lovely quality.", created_at: "2026-12-01T00:00:00.000Z", verified_purchase: 1 }],
  });
  const response = await worker.fetch(new Request(origin + "/products/1/reviews", { headers: { Origin: origin } }), { DB });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.summary.review_count, 1);
  assert.equal(body.reviews.length, 1);
  assert.equal(body.reviews[0].verified_purchase, true);
  assert.equal("email" in body.reviews[0], false);
});

test("admin moderation queue includes the catalogue product name", async () => {
  const DB = mockDb({
    reviews: [{
      id: "review-1",
      product_key: "1",
      product_name: "Sherpa Blanket",
      order_item_id: "item-1",
      order_id: "order-1",
      customer_id: customer.id,
      rating: 5,
      title: "Excellent",
      body: "A verified review with enough detail.",
      status: "pending",
      verified_purchase: 1,
      email: customer.email,
      full_name: customer.full_name,
      order_ref: "MT-TEST"
    }]
  });
  const response = await worker.fetch(new Request(origin + "/admin/reviews?status=pending", {
    headers: { Origin: origin, Authorization: "Bearer admin-review-secret" }
  }), { DB, ADMIN_API_TOKEN: "admin-review-secret" });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.reviews[0].product_name, "Sherpa Blanket");
});

test("invalid review ratings are rejected", async () => {
  const DB = mockDb();
  const response = await worker.fetch(new Request(origin + "/customer/reviews", {
    method: "POST",
    headers: { Origin: origin, Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ order_item_id: "item-1", rating: 6, body: "A sufficiently detailed review of this product." }),
  }), { DB });
  assert.equal(response.status, 400);
});
