import { describe, it, expect, vi, afterEach } from "vitest";
import { createClient } from "../src/index.js";

describe("deduplication", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("dedupes concurrent GET with same key", async () => {
    let resolveFetch!: (v: Response) => void;
    const gate = new Promise<Response>((r) => {
      resolveFetch = r;
    });

    globalThis.fetch = vi.fn().mockImplementation(() => gate);

    const api = createClient({
      baseURL: "https://api.example.com",
      dedupe: true,
    });

    const p1 = api.get("/same");
    const p2 = api.get("/same");
    resolveFetch!(
      new Response(JSON.stringify({ x: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const [a, b] = await Promise.all([p1, p2]);
    expect(a).toEqual(b);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("does not dedupe when dedupe is false", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response(JSON.stringify({ x: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      dedupe: false,
    });

    await api.get("/same");
    await api.get("/same");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
