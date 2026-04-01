import { describe, it, expect, vi, afterEach } from "vitest";
import { createClient } from "../src/index.js";

describe("memory cache", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("caches GET responses until TTL", async () => {
    vi.useFakeTimers();
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response(JSON.stringify({ n: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      cache: "memory",
      cacheTTL: 1000,
    });

    const a = await api.get("/cached");
    const b = await api.get("/cached");
    expect(a).toEqual(b);
    expect(fetch).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1001);
    await api.get("/cached");
    expect(fetch).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("cacheStore.clear removes entries", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response(JSON.stringify({ v: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      cache: "memory",
      cacheTTL: 60_000,
    });

    await api.get("/k");
    api.cacheStore?.clear();
    await api.get("/k");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("cacheStore.delete drops a key", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response(JSON.stringify({ v: 2 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      cache: "memory",
      cacheTTL: 60_000,
    });

    await api.get("/only");
    const key = [...(api.cacheStore?.keys() ?? [])][0];
    expect(key).toBeDefined();
    api.cacheStore?.delete(key!);
    await api.get("/only");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
