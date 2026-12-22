import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker.js";

const origin = "https://maisontenacious.com";

function mockDb({ collections = [], catalogue = [], pairings = [] } = {}) {
  function resultFor(sql) {
    if (sql.includes("FROM maison_product_taxonomy GROUP BY")) return collections;
    if (sql.includes("FROM maison_product_taxonomy t JOIN product_pricing")) return catalogue;
    if (sql.includes("FROM maison_pairings p JOIN maison_pairing_items")) return pairings;
    return [];
  }
  return {
    prepare(sql) {
      return {
        all: async () => ({ results: resultFor(sql) }),
        bind() {
          return { all: async () => ({ results: resultFor(sql) }) };
        },
      };
    },
  };
}

test("Maison collections API returns the seeded collection counts", async () => {
  const DB = mockDb({ collections: [
    { collection: "Maison Apparel", product_count: 12 },
    { collection: "Maison Accessories", product_count: 6 },
    { collection: "Maison Living", product_count: 4 },
  ] });
  const response = await worker.fetch(new Request(origin + "/maison/collections", { headers: { Origin: origin } }), { DB });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.collections.map(x => x.product_count), [12, 6, 4]);
});

test("Maison catalogue groups variants under the server-owned taxonomy", async () => {
  const DB = mockDb({ catalogue: [
    { product_key: "1", collection: "Maison Living", edit: "The Living Edit", display_order: 1, product_name: "Sherpa Blanket", base_price_minor: 9900, currency: "USD", size: "One Size", color: "Black", variant_price_minor: 9900, variant_currency: "USD" },
    { product_key: "1", collection: "Maison Living", edit: "The Living Edit", display_order: 1, product_name: "Sherpa Blanket", base_price_minor: 9900, currency: "USD", size: "One Size", color: "White", variant_price_minor: 9900, variant_currency: "USD" },
    { product_key: "2", collection: "Maison Accessories", edit: "The Carry Edit", display_order: 2, product_name: "Laptop Sleeve", base_price_minor: 5800, currency: "USD", size: "13", color: "Black", variant_price_minor: 5800, variant_currency: "USD" },
  ] });
  const response = await worker.fetch(new Request(origin + "/maison/catalogue", { headers: { Origin: origin } }), { DB });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.products.length, 2);
  assert.equal(body.products[0].product_key, "1");
  assert.equal(body.products[0].variants.length, 2);
  assert.equal(body.products[0].collection, "Maison Living");
  assert.equal("printful_variant_id" in body.products[0].variants[0], false);
});

test("Pairing Atelier API returns all three curated pairs with product variants", async () => {
  const pairings = [
    ["living-ritual","The Living Ritual","1","Sherpa Blanket","Maison Living","The Living Edit","Black","One Size"],
    ["living-ritual","The Living Ritual","12","Round Mouse Pad","Maison Living","The Everyday Edit","Black","One Size"],
    ["daily-carry","The Daily Carry","8","Large Tote Bag","Maison Accessories","The Carry Edit","Black","One Size"],
    ["daily-carry","The Daily Carry","16","Classic Dad Hat","Maison Accessories","The Everyday Edit","Black","One Size"],
    ["table-ritual","The Table Ritual","9","Travel Mug with Handle","Maison Living","The Table Edit","White","25 oz"],
    ["table-ritual","The Table Ritual","22","White Glossy Mug","Maison Living","The Table Edit","White","11 oz"],
  ].map(([id,title,product_key,product_name,product_collection,edit,default_color,default_size],i)=>({
    id,slug:id,title,description:"Curated Maison pairing.",collection:id==="daily-carry"?"Maison Accessories":"Maison Living",display_order:id==="living-ritual"?1:id==="daily-carry"?2:3,
    product_key,product_name,product_collection,edit,item_order:i%2+1,default_color,default_size,base_price_minor:5000,currency:"USD",
    size:default_size,color:default_color,variant_price_minor:5000,variant_currency:"USD",
  }));
  const DB = mockDb({ pairings });
  const response = await worker.fetch(new Request(origin + "/maison/pairings", { headers: { Origin: origin } }), { DB });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.pairings.length, 3);
  assert.deepEqual(body.pairings.map(x => x.items.length), [2, 2, 2]);
  assert.equal(body.pairings[2].items[0].default_size, "25 oz");
  assert.equal(body.pairings[2].items[1].default_size, "11 oz");
});

test("Maison public catalogue endpoints are read-only", async () => {
  const response = await worker.fetch(new Request(origin + "/maison/pairings", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: "{}",
  }), { DB: mockDb() });
  assert.equal(response.status, 405);
});
