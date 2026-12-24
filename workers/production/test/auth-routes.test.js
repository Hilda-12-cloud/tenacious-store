import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import worker from "../worker.js";

const origin = "https://maisontenacious.com";

test("legacy six-digit verification endpoints no longer send through Zoho CPaaS", async () => {
  for (const path of ["/customer/auth/request-code", "/customer/auth/verify-code"]) {
    const response = await worker.fetch(new Request(origin + path, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: "{}",
    }), {});
    assert.equal(response.status, 410);
    assert.deepEqual(await response.json(), { error: "email_link_auth_required" });
  }
});

test("public health route remains available", async () => {
  const response = await worker.fetch(new Request(origin + "/health"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("Postmark email-link auth and Zoho transactional mail remain in the Worker", async () => {
  const source = await readFile(new URL("../worker.js", import.meta.url), "utf8");
  assert.match(source, /customer\/auth\/request-link/);
  assert.match(source, /customer\/auth\/confirm-link/);
  assert.match(source, /sendPostmarkVerification/);
  assert.match(source, /sendZohoTransactional/);
  assert.match(source, /sendPaidOrderEmail/);
  assert.equal(source.includes("async function customerAuthRequest("), false);
  assert.equal(source.includes("async function customerAuthVerify("), false);
  assert.doesNotMatch(source, /Verification code sent/);
  assert.equal(source.includes('if (url.pathname === "/customer/auth/request-code" && request.method === "POST") return json({error:"email_link_auth_required"},410);'), true);
  assert.equal(source.includes('if (url.pathname === "/customer/auth/verify-code" && request.method === "POST") return json({error:"email_link_auth_required"},410);'), true);
  assert.match(source, /single-use email verification link delivered through Postmark/);
  assert.doesNotMatch(source, /Dutch/);
});

test("customer feature APIs require an authenticated customer session", async () => {
  const paths = [
    "/customer/first-access",
    "/customer/concierge/history",
    "/customer/concierge/profile",
    "/customer/gifting/experience",
    "/customer/atelier-journal",
    "/customer/inner-circle",
    "/customer/time-capsules",
    "/customer/discovery-passport",
    "/customer/discovery-passport/events",
    "/customer/maison-memory",
    "/customer/achievements",
    "/customer/loyalty",
    "/customer/preferences",
    "/customer/addresses",
    "/customer/orders",
    "/customer/messages",
    "/customer/reviews",
    "/customer/reviews/eligible",
  ];
  for (const path of paths) {
    const response = await worker.fetch(new Request(origin + path, {
      headers: { Origin: origin },
    }), {});
    assert.equal(response.status, 401, `${path} must require a customer session`);
  }
});

test("Maison discovery records remain private and never affect growth or loyalty", async () => {
  const source = await readFile(new URL("../worker.js", import.meta.url), "utf8");
  assert.match(source, /customer\/discovery-passport\/events/);
  assert.match(source, /points_awarded:0,loyalty_effect:false/);
  assert.match(source, /'journal_read','collection_explored','category_explored','preview_interest','design_story_read'/);
});

test("Maison feature administration APIs require the admin token", async () => {
  const paths = [
    "/admin/first-access/offers",
    "/admin/concierge/requests",
    "/admin/gifting/experiences",
    "/admin/atelier-journal",
    "/admin/inner-circle/invitations",
    "/admin/messages/reports",
    "/admin/reviews",
    "/admin/customers/customer-1/recommendations",
  ];
  for (const path of paths) {
    const response = await worker.fetch(new Request(origin + path, {
      headers: { Origin: origin },
    }), {});
    assert.equal(response.status, 401, `${path} must require admin authentication`);
  }
});
