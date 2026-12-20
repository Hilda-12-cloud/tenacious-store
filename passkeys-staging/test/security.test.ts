import { describe, expect, it } from "vitest";
import worker from "../src/index";

const env = {} as never;

describe("passkey staging Worker boundary", () => {
  it("does not expose unknown routes", async () => {
    const response = await worker.fetch(new Request("https://tenacious-passkeys-staging.hildaocran3.workers.dev/not-a-route"), env);
    expect(response.status).toBe(404);
  });

  it("rejects cross-origin requests", async () => {
    const response = await worker.fetch(new Request("https://tenacious-passkeys-staging.hildaocran3.workers.dev/customer/passkeys/authenticate/options", {
      method: "POST",
      headers: { Origin: "https://maisontenacious.com", "Content-Type": "application/json" },
      body: "{}",
    }), env);
    expect(response.status).toBe(403);
  });

  it("rejects requests without the exact staging origin", async () => {
    const response = await worker.fetch(new Request("https://tenacious-passkeys-staging.hildaocran3.workers.dev/customer/passkeys/authenticate/options", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }), env);
    expect(response.status).toBe(403);
  });

  it("rejects non-JSON bodies before touching D1", async () => {
    const response = await worker.fetch(new Request("https://tenacious-passkeys-staging.hildaocran3.workers.dev/customer/passkeys/authenticate/options", {
      method: "POST",
      headers: { Origin: "https://tenacious-passkeys-staging.hildaocran3.workers.dev", "Content-Type": "text/plain" },
      body: "not json",
    }), env);
    expect(response.status).toBe(415);
  });

  it("rejects oversized bodies before touching D1", async () => {
    const response = await worker.fetch(new Request("https://tenacious-passkeys-staging.hildaocran3.workers.dev/customer/passkeys/authenticate/options", {
      method: "POST",
      headers: { Origin: "https://tenacious-passkeys-staging.hildaocran3.workers.dev", "Content-Type": "application/json" },
      body: JSON.stringify({ payload: "x".repeat(65 * 1024) }),
    }), env);
    expect(response.status).toBe(413);
  });
});


function mockD1(challengeRow: { id: string; customer_id: string | null; credential_id: string | null } | null) {
  return {
    prepare(sql: string) {
      return {
        bind(..._values: unknown[]) { return this; },
        async first() {
          if (sql.includes("INSERT INTO passkey_rate_limits")) return { request_count: 1 };
          if (sql.includes("SELECT id,customer_id,credential_id FROM passkey_challenges")) return challengeRow;
          if (sql.includes("SELECT credential_id,customer_id,public_key")) return null; // revoked or unknown credential
          return null;
        },
        async run() { return { meta: { changes: 1 } }; },
      };
    },
  };
}

function verifyRequest(challenge: string) {
  const clientDataJSON = btoa(JSON.stringify({ challenge }));
  return new Request("https://tenacious-passkeys-staging.hildaocran3.workers.dev/customer/passkeys/authenticate/verify", {
    method: "POST",
    headers: {
      Origin: "https://tenacious-passkeys-staging.hildaocran3.workers.dev",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ response: { id: "credential-test-id", response: { clientDataJSON } } }),
  });
}

describe("passkey challenge and credential rejection", () => {
  it("rejects an expired or already-consumed challenge", async () => {
    const isolatedEnv = { DB: mockD1(null) } as never;
    const response = await worker.fetch(verifyRequest("expired-or-consumed"), isolatedEnv);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: "challenge_expired_or_invalid" });
  });

  it("rejects a revoked or unknown credential before issuing a session", async () => {
    const isolatedEnv = {
      DB: mockD1({ id: "challenge-1", customer_id: null, credential_id: null }),
    } as never;
    const response = await worker.fetch(verifyRequest("valid-one-time-challenge"), isolatedEnv);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ error: "passkey_not_found" });
  });
});
