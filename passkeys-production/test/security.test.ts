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
