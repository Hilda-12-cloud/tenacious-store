import { describe, it, expect } from "vitest";
import worker from "../src/index";
const env = { ALLOWED_ORIGINS: "https://maisontenacious.com" } as never;
describe("production passkey service", () => {
  it("rejects unapproved origins", async () => {
    const r = await worker.fetch(new Request("https://api.maisontenacious.com/customer/passkeys/authenticate/options", { method: "POST", headers: { Origin: "https://evil.example" } }), env);
    expect(r.status).toBe(403);
  });
  it("rejects requests without an allowed origin", async () => {
    const r = await worker.fetch(new Request("https://api.maisontenacious.com/customer/passkeys/authenticate/options", { method: "POST" }), env);
    expect(r.status).toBe(403);
  });
  it("answers exact-origin preflight", async () => {
    const r = await worker.fetch(new Request("https://api.maisontenacious.com/customer/passkeys/authenticate/options", { method: "OPTIONS", headers: { Origin: "https://maisontenacious.com" } }), env);
    expect(r.status).toBe(204);
    expect(r.headers.get("access-control-allow-origin")).toBe("https://maisontenacious.com");
    expect(r.headers.get("access-control-allow-origin")).not.toBe("*");
  });
});

describe("passkey registration step-up authentication", () => {
  it("requires a fresh email-link session before registration options are issued", async () => {
    const staleCreatedAt = new Date(Date.now() - 11 * 60 * 1000).toISOString();
    const DB = {
      prepare(sql: string) {
        return {
          bind() {
            return {
              first: async () => {
                if (sql.includes("INSERT INTO passkey_rate_limits")) return { count: 1 };
                if (sql.includes("SELECT c.id,c.email,c.full_name,s.created_at")) {
                  return { id: "test-customer", email: "test@example.invalid", full_name: "Test", session_created_at: staleCreatedAt };
                }
                return null;
              },
            };
          },
        };
      },
    };
    const env = { DB, ALLOWED_ORIGINS: "https://maisontenacious.com" } as never;
    const response = await worker.fetch(new Request("https://api.maisontenacious.com/customer/passkeys/register/options", {
      method: "POST",
      headers: {
        Origin: "https://maisontenacious.com",
        Authorization: "Bearer " + "x".repeat(48),
        "Content-Type": "application/json",
      },
      body: "{}",
    }), env);
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "recent_authentication_required" });
  });

  const readyDb = {
    prepare() {
      return { first: async () => ({ n: 5 }) };
    },
  };

  it("exposes a ready health check without requiring a storefront origin", async () => {
    const response = await worker.fetch(new Request("https://api.maisontenacious.com/health"), { DB: readyDb } as never);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    await expect(response.json()).resolves.toMatchObject({ status: "ok", service: "passkeys" });
  });

  it("allows the approved storefront to feature-detect the ready passkey service", async () => {
    const response = await worker.fetch(new Request("https://api.maisontenacious.com/health", {
      headers: { Origin: "https://maisontenacious.com" },
    }), { DB: readyDb } as never);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("https://maisontenacious.com");
    expect(response.headers.get("vary")).toBe("Origin");
  });

  it("does not grant health-check CORS to an unapproved origin", async () => {
    const response = await worker.fetch(new Request("https://api.maisontenacious.com/health", {
      headers: { Origin: "https://evil.example" },
    }), { DB: readyDb } as never);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("keeps passkey controls unavailable until the additive schema exists", async () => {
    const response = await worker.fetch(new Request("https://api.maisontenacious.com/health"), {
      DB: { prepare() { return { first: async () => ({ n: 2 }) }; } },
    } as never);
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ status: "degraded", service: "passkeys" });
  });
});
