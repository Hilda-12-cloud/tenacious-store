import { TEST_PAGE } from "./test-page";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";

interface Env {
  DB: D1Database;
  RP_ID?: string;
  RP_NAME?: string;
  ALLOWED_ORIGIN?: string;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

const MAX_BODY_BYTES = 64 * 1024;
const RATE_WINDOW_MS = 15 * 60_000;

async function rateLimit(env: Env, key: string, maximum: number) {
  const timestamp = Date.now();
  const windowStart = new Date(timestamp - RATE_WINDOW_MS).toISOString();
  const keyHash = await sha256(key);
  const result = await env.DB.prepare(
    `INSERT INTO passkey_rate_limits (key_hash,window_started_at,request_count,updated_at)
     VALUES (?,?,1,?)
     ON CONFLICT(key_hash) DO UPDATE SET
       request_count=CASE WHEN passkey_rate_limits.window_started_at<=? THEN 1 ELSE passkey_rate_limits.request_count+1 END,
       window_started_at=CASE WHEN passkey_rate_limits.window_started_at<=? THEN excluded.window_started_at ELSE passkey_rate_limits.window_started_at END,
       updated_at=excluded.updated_at
     RETURNING request_count`,
  ).bind(keyHash, new Date(timestamp).toISOString(), now(), windowStart, windowStart).first<{ request_count: number }>();
  return (result?.request_count ?? maximum + 1) <= maximum;
}

async function validatePost(request: Request) {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "unsupported_media_type" }, 415);
  }
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > MAX_BODY_BYTES) return json({ error: "payload_too_large" }, 413);
  const bytes = await request.clone().arrayBuffer();
  if (bytes.byteLength > MAX_BODY_BYTES) return json({ error: "payload_too_large" }, 413);
  return null;
}

const now = () => new Date().toISOString();
const randomId = (bytes = 24) => {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};
const hex = (data: ArrayBuffer) =>
  [...new Uint8Array(data)].map((v) => v.toString(16).padStart(2, "0")).join("");
const sha256 = async (value: string) =>
  hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));

function sessionTokenFromRequest(request: Request) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const cookieToken = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith("__Host-tenacious_staging_session="))?.slice("__Host-tenacious_staging_session=".length) || "";
  const bearer = request.headers.get("Authorization") || "";
  const bearerToken = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
  return cookieToken || bearerToken;
}

async function customerFromSession(request: Request, env: Env) {
  const token = sessionTokenFromRequest(request);
  if (!token || token.length < 32) return null;
  const tokenHash = await sha256(token);
  return env.DB.prepare(
    "SELECT c.id, c.email, c.full_name FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>?",
  ).bind(tokenHash, now()).first<{ id: string; email: string; full_name: string | null }>();
}

async function sessionStatus(request: Request, env: Env) {
  const customer = await customerFromSession(request, env);
  if (!customer) return json({ authenticated: false }, 401);
  return json({ authenticated: true, customer: { email: customer.email, name: customer.full_name } });
}

async function logout(request: Request, env: Env) {
  const token = sessionTokenFromRequest(request);
  if (token && token.length >= 32) {
    await env.DB.prepare("UPDATE customer_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL")
      .bind(now(), await sha256(token)).run();
  }
  const response = json({ loggedOut: true });
  response.headers.append("set-cookie", "__Host-tenacious_staging_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict");
  return response;
}

async function saveChallenge(env: Env, challenge: string, customerId: string | null, credentialId: string | null, purpose: "registration" | "authentication") {
  const id = randomId();
  await env.DB.prepare(
    "INSERT INTO passkey_challenges (id,challenge,customer_id,credential_id,purpose,expires_at,created_at) VALUES (?,?,?,?,?,?,?)",
  ).bind(id, challenge, customerId, credentialId, purpose, new Date(Date.now() + 5 * 60_000).toISOString(), now()).run();
  return id;
}

async function consumeChallenge(env: Env, challenge: string, purpose: "registration" | "authentication") {
  const row = await env.DB.prepare(
    "SELECT id,customer_id,credential_id FROM passkey_challenges WHERE challenge=? AND purpose=? AND consumed_at IS NULL AND expires_at>?",
  ).bind(challenge, purpose, now()).first<{ id: string; customer_id: string | null; credential_id: string | null }>();
  if (!row) return null;
  const changed = await env.DB.prepare(
    "UPDATE passkey_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL AND expires_at>?",
  ).bind(now(), row.id, now()).run();
  return changed.meta.changes === 1 ? row : null;
}

async function registrationOptions(request: Request, env: Env) {
  const customer = await customerFromSession(request, env);
  if (!customer) return json({ error: "unauthorized" }, 401);
  const rpID = env.RP_ID || "tenacious-passkeys-staging.hildaocran3.workers.dev";
  const handle = await env.DB.prepare("SELECT user_handle FROM passkey_user_handles WHERE customer_id=?").bind(customer.id).first<{ user_handle: string }>();
  const userHandle = handle?.user_handle || randomId(32);
  if (!handle) {
    await env.DB.prepare("INSERT INTO passkey_user_handles (customer_id,user_handle,created_at) VALUES (?,?,?)")
      .bind(customer.id, userHandle, now()).run();
  }
  const existing = await env.DB.prepare("SELECT credential_id,transports_json FROM passkey_credentials WHERE customer_id=? AND revoked_at IS NULL")
    .bind(customer.id).all<{ credential_id: string; transports_json: string }>();
  const options = await generateRegistrationOptions({
    rpName: env.RP_NAME || "Maison Tenacious",
    rpID,
    userID: new TextEncoder().encode(userHandle),
    userName: customer.email,
    userDisplayName: customer.full_name || customer.email,
    attestationType: "none",
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    excludeCredentials: (existing.results || []).map((row) => ({
      id: row.credential_id,
      transports: JSON.parse(row.transports_json || "[]"),
    })),
  });
  await saveChallenge(env, options.challenge, customer.id, null, "registration");
  return json({ options });
}

async function registrationVerify(request: Request, env: Env) {
  const customer = await customerFromSession(request, env);
  if (!customer) return json({ error: "unauthorized" }, 401);
  let body: any;
  try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
  if (!body?.response || typeof body.response !== "object") return json({ error: "invalid_response" }, 400);
  const clientData = body.response.response?.clientDataJSON;
  if (typeof clientData !== "string") return json({ error: "invalid_response" }, 400);
  let decoded: any;
  try { decoded = JSON.parse(atob(clientData.replace(/-/g, "+").replace(/_/g, "/"))); } catch { return json({ error: "invalid_client_data" }, 400); }
  const challengeRow = await consumeChallenge(env, decoded.challenge, "registration");
  if (!challengeRow || challengeRow.customer_id !== customer.id) return json({ error: "challenge_expired_or_invalid" }, 400);
  try {
    const verification = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: decoded.challenge,
      expectedOrigin: env.ALLOWED_ORIGIN || "https://tenacious-passkeys-staging.hildaocran3.workers.dev",
      expectedRPID: env.RP_ID || "tenacious-passkeys-staging.hildaocran3.workers.dev",
      requireUserVerification: true,
    });
    if (!verification.verified || !verification.registrationInfo) return json({ error: "passkey_not_verified" }, 400);
    const info = verification.registrationInfo;
    const credential = info.credential;
    const handle = await env.DB.prepare("SELECT user_handle FROM passkey_user_handles WHERE customer_id=?").bind(customer.id).first<{ user_handle: string }>();
    if (!handle) return json({ error: "user_handle_missing" }, 409);
    await env.DB.prepare(
      "INSERT INTO passkey_credentials (credential_id,customer_id,user_handle,public_key,sign_count,transports_json,device_type,backed_up,credential_name,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    ).bind(
      credential.id, customer.id, handle.user_handle,
      btoa(String.fromCharCode(...credential.publicKey)), credential.counter,
      JSON.stringify(credential.transports || []), info.credentialDeviceType,
      info.credentialBackedUp ? 1 : 0,
      typeof body.name === "string" ? body.name.slice(0, 60) : "My passkey", now(),
    ).run();
    await env.DB.prepare("INSERT INTO passkey_audit_events (id,customer_id,event_type,credential_id,created_at) VALUES (?,?,?,?,?)")
      .bind(randomId(), customer.id, "passkey_registered", credential.id, now()).run();
    return json({ verified: true });
  } catch {
    return json({ error: "passkey_registration_failed" }, 400);
  }
}

async function authenticationOptions(request: Request, env: Env) {
  let body: any;
  try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
  // Discoverable credentials keep this response independent of the submitted email,
  // preventing account enumeration through different allowCredentials lists.
  const options = await generateAuthenticationOptions({
    rpID: env.RP_ID || "tenacious-passkeys-staging.hildaocran3.workers.dev",
    userVerification: "required",
  });
  const challengeId = await saveChallenge(env, options.challenge, null, null, "authentication");
  return json({ options, challengeId });
}

async function authenticationVerify(request: Request, env: Env) {
  let body: any;
  try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const response = body?.response;
  const credentialId = response?.id;
  if (typeof credentialId !== "string" || credentialId.length > 1024) return json({ error: "invalid_response" }, 400);
  if (!(await rateLimit(env, `credential:${credentialId}`, 10))) return json({ error: "rate_limited" }, 429);
  const clientData = response.response?.clientDataJSON;
  if (typeof clientData !== "string") return json({ error: "invalid_response" }, 400);
  let decoded: any;
  try { decoded = JSON.parse(atob(clientData.replace(/-/g, "+").replace(/_/g, "/"))); } catch { return json({ error: "invalid_client_data" }, 400); }
  const challenge = await consumeChallenge(env, decoded.challenge, "authentication");
  if (!challenge) return json({ error: "challenge_expired_or_invalid" }, 400);
  const credential = await env.DB.prepare(
    "SELECT credential_id,customer_id,public_key,sign_count,transports_json FROM passkey_credentials WHERE credential_id=? AND revoked_at IS NULL",
  ).bind(credentialId).first<{ credential_id: string; customer_id: string; public_key: string; sign_count: number; transports_json: string }>();
  if (!credential || (challenge.customer_id && challenge.customer_id !== credential.customer_id)) return json({ error: "passkey_not_found" }, 401);
  try {
    const publicKey = Uint8Array.from(atob(credential.public_key), (c) => c.charCodeAt(0));
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: decoded.challenge,
      expectedOrigin: env.ALLOWED_ORIGIN || "https://tenacious-passkeys-staging.hildaocran3.workers.dev",
      expectedRPID: env.RP_ID || "tenacious-passkeys-staging.hildaocran3.workers.dev",
      credential: {
        id: credential.credential_id,
        publicKey,
        counter: credential.sign_count,
        transports: JSON.parse(credential.transports_json || "[]"),
      },
      requireUserVerification: true,
    });
    if (!verification.verified) return json({ error: "passkey_not_verified" }, 401);
    await env.DB.prepare("UPDATE passkey_credentials SET sign_count=?,last_used_at=? WHERE credential_id=?")
      .bind(verification.authenticationInfo.newCounter, now(), credentialId).run();
    const sessionToken = randomId(32);
    await env.DB.prepare("INSERT INTO customer_sessions (id,customer_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,?)")
      .bind(randomId(), credential.customer_id, await sha256(sessionToken), new Date(Date.now() + 30 * 86400_000).toISOString(), now()).run();
    await env.DB.prepare("INSERT INTO passkey_audit_events (id,customer_id,event_type,credential_id,created_at) VALUES (?,?,?,?,?)")
      .bind(randomId(), credential.customer_id, "passkey_authenticated", credentialId, now()).run();
    const responseResult = json({ verified: true, expiresIn: 30 * 86400 });
    responseResult.headers.append("set-cookie", `__Host-tenacious_staging_session=${sessionToken}; Path=/; Max-Age=${30 * 86400}; Secure; HttpOnly; SameSite=Strict`);
    return responseResult;
  } catch {
    return json({ error: "passkey_authentication_failed" }, 401);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://tenacious-passkeys-staging.hildaocran3.workers.dev";
    const requestOrigin = request.headers.get("Origin");
    if (request.method === "GET" && url.pathname === "/") {
      return new Response(TEST_PAGE, { headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "content-security-policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
      } });
    }
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ status: "ok", environment: "staging" });
    }
    if (request.method === "GET" && url.pathname === "/customer/session") {
      return sessionStatus(request, env);
    }
    if (request.method === "OPTIONS") {
      if (requestOrigin !== allowedOrigin) return json({ error: "origin_not_allowed" }, 403);
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": allowedOrigin, "access-control-allow-methods": "POST,OPTIONS", "access-control-allow-headers": "Authorization,Content-Type", "access-control-max-age": "600", "vary": "Origin" } });
    }
    const routes: Record<string, (request: Request, env: Env) => Promise<Response>> = {
      "/customer/logout": logout,
      "/customer/passkeys/register/options": registrationOptions,
      "/customer/passkeys/register/verify": registrationVerify,
      "/customer/passkeys/authenticate/options": authenticationOptions,
      "/customer/passkeys/authenticate/verify": authenticationVerify,
    };
    const handler = routes[url.pathname];
    if (!handler || request.method !== "POST") return json({ error: "not_found" }, 404);
    if (requestOrigin !== allowedOrigin) return json({ error: "origin_not_allowed" }, 403);
    const invalid = await validatePost(request);
    if (invalid) return invalid;
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (!(await rateLimit(env, `ip:${ip}`, 30))) return json({ error: "rate_limited" }, 429);
    if (url.pathname.startsWith("/customer/passkeys/register/")) {
      const customer = await customerFromSession(request, env);
      if (customer && !(await rateLimit(env, `customer:${customer.id}`, 10))) {
        return json({ error: "rate_limited" }, 429);
      }
    }
    const response = await handler(request, env);
    response.headers.set("access-control-allow-origin", allowedOrigin);
    response.headers.set("vary", "Origin");
    return response;
  },
};
