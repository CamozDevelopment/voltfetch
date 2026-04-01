import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createClient } from "../src/index.js";

describe("retries", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
  });

  it("retries on 5xx for idempotent GET", async () => {
    let n = 0;
    globalThis.fetch = vi.fn().mockImplementation(() => {
      n++;
      if (n < 3) {
        return Promise.resolve(new Response("no", { status: 503 }));
      }
      return Promise.resolve(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    });

    const api = createClient({
      baseURL: "https://api.example.com",
      retries: 3,
      retryDelay: 10,
    });

    const p = api.get("/x");
    await vi.runAllTimersAsync();
    const data = await p;
    expect(data).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("does not retry POST by default", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() => {
      return Promise.resolve(new Response("{}", { status: 503 }));
    });

    const api = createClient({
      baseURL: "https://api.example.com",
      retries: 3,
      retryDelay: 1,
    });

    await expect(api.post("/x", {})).rejects.toMatchObject({ code: "HTTP_ERROR" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries POST when idempotent is true", async () => {
    let n = 0;
    globalThis.fetch = vi.fn().mockImplementation(() => {
      n++;
      if (n < 2) {
        return Promise.resolve(new Response("{}", { status: 503 }));
      }
      return Promise.resolve(
        new Response(JSON.stringify({ ok: 1 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    });

    const api = createClient({
      baseURL: "https://api.example.com",
      retries: 2,
      retryDelay: 5,
    });

    const p = api.post("/x", { a: 1 }, { idempotent: true });
    await vi.runAllTimersAsync();
    await vi.runAllTimersAsync();
    await p;
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("custom retryOn can allow 429", async () => {
    let n = 0;
    globalThis.fetch = vi.fn().mockImplementation(() => {
      n++;
      if (n < 2) {
        return Promise.resolve(new Response("{}", { status: 429 }));
      }
      return Promise.resolve(
        new Response(JSON.stringify({ r: 1 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    });

    const api = createClient({
      baseURL: "https://api.example.com",
      retries: 2,
      retryDelay: 5,
      retryOn: (_e, res) => (res != null && res.status === 429) || false,
    });

    const p = api.get("/lim");
    await vi.runAllTimersAsync();
    const data = await p;
    expect(data).toEqual({ r: 1 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("retryOn as status array retries listed codes", async () => {
    let n = 0;
    globalThis.fetch = vi.fn().mockImplementation(() => {
      n++;
      if (n < 2) {
        return Promise.resolve(new Response("{}", { status: 502 }));
      }
      return Promise.resolve(
        new Response(JSON.stringify({ fixed: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    });

    const api = createClient({
      baseURL: "https://api.example.com",
      retries: 2,
      retryDelay: 5,
      retryOn: [502, 503],
    });

    const p = api.get("/arr");
    await vi.runAllTimersAsync();
    const data = await p;
    expect(data).toEqual({ fixed: true });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("respects Retry-After seconds header", async () => {
    vi.useFakeTimers();
    let n = 0;
    globalThis.fetch = vi.fn().mockImplementation(() => {
      n++;
      if (n < 2) {
        return Promise.resolve(
          new Response("{}", { status: 503, headers: { "retry-after": "1" } })
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ ok: 1 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    });

    const api = createClient({
      baseURL: "https://api.example.com",
      retries: 2,
      retryDelay: 5,
    });

    const p = api.get("/ra");
    await vi.advanceTimersByTimeAsync(1000);
    await vi.runAllTimersAsync();
    await p;
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
