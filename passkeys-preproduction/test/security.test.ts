import { describe, expect, it } from "vitest";
import worker from "../src/index";

const origin = "https://passkeys-preview.maisontenacious.com";
const env = { ALLOWED_ORIGINS: origin } as never;

describe("passkey staging Worker boundary", () => {
  it("does not expose unknown routes", async () => {
    const response = await worker.fetch(new Request(origin + "/not-a-route", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: "{}" }), { DB: mockD1({}), ALLOWED_ORIGINS: origin } as never);
    expect(response.status).toBe(404);
  });

  it("rejects cross-origin requests", async () => {
    const response = await worker.fetch(new Request(origin + "/customer/passkeys/authenticate/options", {
      method: "POST",
      headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
      body: "{}",
    }), env);
    expect(response.status).toBe(403);
  });

  it("rejects requests without the exact staging origin", async () => {
    const response = await worker.fetch(new Request(origin + "/customer/passkeys/authenticate/options", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }), env);
    expect(response.status).toBe(403);
  });

  it("rejects non-JSON bodies before touching D1", async () => {
    const response = await worker.fetch(new Request(origin + "/customer/passkeys/authenticate/options", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "text/plain" },
      body: "not json",
    }), env);
    expect(response.status).toBe(415);
  });

  it("rejects oversized bodies before touching D1", async () => {
    const response = await worker.fetch(new Request(origin + "/customer/passkeys/authenticate/options", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ payload: "x".repeat(65 * 1024) }),
    }), env);
    expect(response.status).toBe(413);
  });
});

function verifyRequest(challenge: string) {
  const clientDataJSON = btoa(JSON.stringify({ type: "webauthn.get", challenge, origin }));
  return new Request(origin + "/customer/passkeys/authenticate/verify", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ response: { id: "credential-test-id", response: { clientDataJSON } } }),
  });
}

function mockD1(options: {
  challengeRow?: { id: string; customer_id: string | null; credential_id: string | null } | null;
  updateChanges?: number;
  credentialRow?: { credential_id: string; customer_id: string; user_handle: string; public_key: string; sign_count: number; transports_json: string } | null;
  sessionRow?: { id: string; email: string; full_name: string | null; session_created_at?: string } | null;
  sqlSeen?: string[];
}) {
  const sqlSeen = options.sqlSeen || [];
  return {
    prepare(sql: string) {
      sqlSeen.push(sql);
      return {
        bind(..._values: unknown[]) { return this; },
        async first() {
          if (sql.includes("INSERT INTO passkey_rate_limits")) return { count: 1 };
          if (sql.includes("SELECT id,customer_id FROM passkey_challenges")) return options.challengeRow ?? null;
          if (sql.includes("SELECT credential_id,customer_id,user_handle,public_key")) return options.credentialRow ?? null;
          if (sql.includes("SELECT c.id,c.email,c.full_name,s.created_at")) return options.sessionRow ?? null;
          return null;
        },
        async run() { return { meta: { changes: options.updateChanges ?? 1 } }; },
      };
    },
  };
}

describe("passkey challenge and credential rejection", () => {
  it("rejects an expired or already-consumed challenge", async () => {
    const isolatedEnv = { DB: mockD1({ challengeRow: null }), ALLOWED_ORIGINS: origin } as never;
    const response = await worker.fetch(verifyRequest("expired-or-consumed"), isolatedEnv);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: "challenge_expired_or_invalid" });
  });

  it("rejects a challenge if another request consumed it first", async () => {
    const sqlSeen: string[] = [];
    const isolatedEnv = { DB: mockD1({
      challengeRow: { id: "challenge-1", customer_id: null, credential_id: null },
      updateChanges: 0,
      sqlSeen,
    }), ALLOWED_ORIGINS: origin } as never;
    const response = await worker.fetch(verifyRequest("concurrently-consumed"), isolatedEnv);
    expect(response.status).toBe(400);
    expect(sqlSeen.some((sql) => sql.includes("consumed_at IS NULL AND expires_at>?"))).toBe(true);
  });

  it("rejects an unknown or revoked credential before issuing a session", async () => {
    const sqlSeen: string[] = [];
    const isolatedEnv = { DB: mockD1({
      challengeRow: { id: "challenge-1", customer_id: null, credential_id: null },
      credentialRow: null,
      sqlSeen,
    }), ALLOWED_ORIGINS: origin } as never;
    const response = await worker.fetch(verifyRequest("valid-one-time-challenge"), isolatedEnv);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ error: "passkey_not_found" });
    expect(sqlSeen.some((sql) => sql.includes("revoked_at IS NULL"))).toBe(true);
  });

  it("rejects expired or revoked staging sessions during registration", async () => {
    const sqlSeen: string[] = [];
    const request = new Request(origin + "/customer/passkeys/register/options", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", Authorization: "Bearer " + "x".repeat(40) },
      body: "{}",
    });
    const isolatedEnv = { DB: mockD1({ sessionRow: null, sqlSeen }), ALLOWED_ORIGINS: origin } as never;
    const response = await worker.fetch(request, isolatedEnv);
    expect(response.status).toBe(401);
    expect(sqlSeen.some((sql) => sql.includes("revoked_at IS NULL") && sql.includes("expires_at>?"))).toBe(true);
  });
});

describe("staging test page token handling", () => {
  it("does not persist passkey-issued bearer tokens in browser storage", async () => {
    const page = await (await import("../src/test-page")).TEST_PAGE;
    expect(page).not.toContain("sessionStorage");
    expect(page).not.toContain("localStorage");
  });
});

describe("protected staging session lifecycle", () => {
  it("accepts a valid bearer token on the protected session endpoint", async () => {
    const sqlSeen: string[] = [];
    const request = new Request(origin + "/customer/session", {
      headers: { Authorization: "Bearer " + "s".repeat(43) },
    });
    const isolatedEnv = { DB: mockD1({
      sessionRow: { id: "customer-1", email: "test@example.invalid", full_name: "Test Customer", session_created_at: new Date().toISOString() },
      sqlSeen,
    }), ALLOWED_ORIGINS: origin } as never;
    const response = await worker.fetch(request, isolatedEnv);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ authenticated: true, customer: { email: "test@example.invalid" } });
    expect(sqlSeen.some((sql) => sql.includes("s.token_hash=?") && sql.includes("revoked_at IS NULL") && sql.includes("expires_at>?"))).toBe(true);
  });

  it("revokes the current bearer session on logout without setting cookies", async () => {
    const sqlSeen: string[] = [];
    const request = new Request(origin + "/customer/logout", {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Authorization: "Bearer " + "s".repeat(43),
      },
      body: "{}",
    });
    const isolatedEnv = { DB: mockD1({ sqlSeen }), ALLOWED_ORIGINS: origin } as never;
    const response = await worker.fetch(request, isolatedEnv);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ loggedOut: true });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(sqlSeen.some((sql) => sql.includes("UPDATE customer_sessions SET revoked_at=? WHERE token_hash=?"))).toBe(true);
  });
});

describe("bearer session and registration safeguards", () => {
  it("rejects cookie-only sessions", async () => {
    const response = await worker.fetch(new Request(origin + "/customer/session", {
      headers: { Cookie: "__Host-tenacious_preproduction_session=" + "s".repeat(43) },
    }), { DB: mockD1({}), ALLOWED_ORIGINS: origin } as never);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ authenticated: false });
  });

  it("requires a recently created session before registering a passkey", async () => {
    const sqlSeen: string[] = [];
    const request = new Request(origin + "/customer/passkeys/register/options", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", Authorization: "Bearer " + "x".repeat(40) },
      body: "{}",
    });
    const isolatedEnv = { DB: mockD1({
      sessionRow: {
        id: "customer-1",
        email: "test@example.invalid",
        full_name: "Test Customer",
        session_created_at: new Date(Date.now() - 11 * 60_000).toISOString(),
      },
      sqlSeen,
    }), ALLOWED_ORIGINS: origin } as never;
    const response = await worker.fetch(request, isolatedEnv);
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ error: "recent_authentication_required" });
  });
});
