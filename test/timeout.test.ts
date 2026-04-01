import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createClient } from "../src/index.js";

describe("timeout", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
  });

  it("aborts after timeout and throws TIMEOUT", async () => {
    globalThis.fetch = vi.fn().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal as AbortSignal;
          const onAbort = (): void => {
            reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
          };
          if (signal.aborted) {
            onAbort();
            return;
          }
          signal.addEventListener("abort", onAbort);
        })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      timeout: 50,
      retries: 0,
    });

    const p = api.get("/slow");
    const assertRejects = expect(p).rejects.toMatchObject({
      name: "VoltFetchError",
      code: "TIMEOUT",
    });
    await vi.advanceTimersByTimeAsync(60);
    await assertRejects;
  });

  it("clears timer when request completes quickly", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("{}", { status: 200, headers: { "content-type": "application/json" } })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      timeout: 10_000,
    });

    await api.get("/fast");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
