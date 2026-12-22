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
});
