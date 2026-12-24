import { createHash, randomBytes, randomUUID } from "node:crypto";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const apiToken = process.env.CLOUDFLARE_API_TOKEN;
const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;
const baseUrl = (process.env.PASSKEY_PREPRODUCTION_URL || "").replace(/\/$/, "");
if (!accountId || !apiToken || !databaseId || !baseUrl) throw new Error("Missing preproduction smoke-test configuration.");

const d1Url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
const testCustomers = [];

async function query(sql, params = []) {
  const response = await fetch(d1Url, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ sql, params }),
    signal: AbortSignal.timeout(20000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success !== true) {
    throw new Error(`D1 query failed (HTTP ${response.status}): ${JSON.stringify(payload.errors || payload.messages || [])}`);
  }
  return payload.result?.[0]?.results || [];
}

async function call(path, options = {}) {
  const response = await fetch(baseUrl + path, { ...options, signal: AbortSignal.timeout(15000) });
  return { status: response.status, body: await response.json().catch(() => ({})) };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function createSession(stale = false) {
  const customerId = randomUUID();
  const token = randomBytes(32).toString("hex");
  const createdAt = new Date(Date.now() - (stale ? 11 * 60_000 : 0)).toISOString();
  const expiresAt = new Date(Date.now() + 30 * 86400_000).toISOString();
  testCustomers.push(customerId);
  await query("INSERT INTO customers (id,email,full_name,created_at) VALUES (?,?,?,?)", [
    customerId, `passkey-smoke-${customerId}@example.invalid`, "Preproduction smoke test", createdAt,
  ]);
  await query("INSERT INTO customer_sessions (id,customer_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,?)", [
    randomUUID(), customerId, createHash("sha256").update(token).digest("hex"), expiresAt, createdAt,
  ]);
  return { customerId, token };
}

try {
  const health = await call("/health");
  assert(health.status === 200 && health.body.status === "ok", "Preproduction health check failed.");

  const fresh = await createSession();
  const session = await call("/customer/session", { headers: { Authorization: `Bearer ${fresh.token}` } });
  assert(session.status === 200 && session.body.authenticated === true, "Valid bearer session was not accepted.");

  const options = await call("/customer/passkeys/register/options", {
    method: "POST",
    headers: { Origin: baseUrl, Authorization: `Bearer ${fresh.token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  assert(options.status === 200 && options.body.options?.challenge, "Fresh bearer session could not obtain registration options.");

  const logout = await call("/customer/logout", {
    method: "POST",
    headers: { Origin: baseUrl, Authorization: `Bearer ${fresh.token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  assert(logout.status === 200 && logout.body.loggedOut === true, "Bearer logout failed.");

  const replay = await call("/customer/session", { headers: { Authorization: `Bearer ${fresh.token}` } });
  assert(replay.status === 401 && replay.body.authenticated === false, "Revoked bearer token was still accepted.");

  const stale = await createSession(true);
  const blocked = await call("/customer/passkeys/register/options", {
    method: "POST",
    headers: { Origin: baseUrl, Authorization: `Bearer ${stale.token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  assert(blocked.status === 403 && blocked.body.error === "recent_authentication_required", "Recent-authentication gate did not reject the stale session.");

  console.log("Preproduction live smoke passed: health, bearer session, registration step-up, logout and 401 replay.");
} finally {
  for (const customerId of testCustomers) {
    await query("DELETE FROM passkey_challenges WHERE customer_id=?", [customerId]).catch(() => {});
    await query("DELETE FROM passkey_user_handles WHERE customer_id=?", [customerId]).catch(() => {});
    await query("DELETE FROM customer_sessions WHERE customer_id=?", [customerId]).catch(() => {});
    await query("DELETE FROM customers WHERE id=?", [customerId]).catch(() => {});
  }
}
