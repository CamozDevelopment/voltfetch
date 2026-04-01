/**
 * Edge / Workers pattern: no Node APIs — only global fetch.
 *
 * In Cloudflare Workers or Vercel Edge, import from "@camozdevelopment/voltfetch" after bundling.
 * This file is illustrative; run it with tsx only if fetch is available.
 */
import { createClient } from "../src/index.js";

export default {
  async fetch(_request: Request): Promise<Response> {
    const api = createClient({
      baseURL: "https://httpbin.org",
      allowedDomains: ["httpbin.org"],
      blockPrivateIPs: true,
      maxRedirects: 5,
    });

    try {
      const data = await api.get("/get", { parseAs: "json" });
      return Response.json(data);
    } catch (e) {
      return new Response(String(e), { status: 502 });
    }
  },
};
