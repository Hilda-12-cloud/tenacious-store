import passkeyWorker from "../../passkeys-production/src/index";
import { TEST_PAGE } from "./test-page";

export default {
  async fetch(request: Request, env: any) {
    const url = new URL(request.url);
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      return new Response(TEST_PAGE, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
        },
      });
    }
    return passkeyWorker.fetch(request, env);
  },
};
