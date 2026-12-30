import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker.js";

const origin = "https://maisontenacious.com";
const customer = {
  id: "tracking-customer",
  email: "tracking@example.invalid",
  full_name: "Tracking Tester",
  phone: null,
  created_at: "2026-01-01T00:00:00.000Z",
  total_orders: 1,
  total_spent_minor: 10000,
  loyalty_tier: "Standard",
  subscribed_updates: 0,
  birthday: null,
};

const order = {
  id: "order-1",
  order_ref: "MT-TRACK-TEST",
  status: "fulfilling",
  currency: "GHS",
  subtotal_minor: 10000,
  discount_minor: 0,
  shipping_minor: 1000,
  total_minor: 11000,
  ship_name: "Tracking Tester",
  ship_address1: "Test Street",
  ship_address2: null,
  ship_city: "Accra",
  ship_state: null,
  ship_postcode: null,
  ship_country: "Ghana",
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-02T00:00:00.000Z",
};

const tracking = {
  carrier: "DHL",
  tracking_number: "TEST-TRACK-123",
  tracking_url: "https://tracking.example.invalid/TEST-TRACK-123",
  status: "in_transit",
  shipped_at: "2026-12-02T00:00:00.000Z",
  delivered_at: null,
};

function mockDb() {
  return {
    prepare(sql) {
      return {
        bind() {
          return {
            first: async () => {
              if (sql.includes("FROM customer_sessions s JOIN customers c")) return customer;
              if (sql.includes("FROM tracking WHERE order_id")) return tracking;
              return null;
            },
            all: async () => sql.includes("FROM orders WHERE customer_id") ? { results: [order] } : { results: [] },
          };
        },
      };
    },
  };
}

test("customer order history includes current Printful tracking details", async () => {
  const response = await worker.fetch(new Request(origin + "/customer/orders", {
    headers: { Origin: origin, Authorization: "Bearer " + "o".repeat(40) },
  }), { DB: mockDb() });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.orders.length, 1);
  assert.equal(body.orders[0].progress_label, "Shipped");
  assert.equal(body.orders[0].tracking.carrier, "DHL");
  assert.equal(body.orders[0].tracking.tracking_number, "TEST-TRACK-123");
  assert.equal(body.orders[0].tracking.tracking_url, tracking.tracking_url);
});
