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
