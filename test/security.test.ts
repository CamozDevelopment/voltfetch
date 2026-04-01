import { describe, it, expect, vi, afterEach } from "vitest";
import {
  createClient,
  VoltFetchError,
  assertUrlSafe,
  isPrivateOrLocalHost,
} from "../src/index.js";

describe("security", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("blocks disallowed domains", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const api = createClient({
      baseURL: "https://evil.com",
      allowedDomains: ["api.example.com"],
    });

    await expect(api.get("https://api.example.com/ok")).resolves.toEqual({ ok: true });
    await expect(api.get("https://evil.com/x")).rejects.toMatchObject({
      code: "SECURITY_ERROR",
    });
    expect(fetch).toHaveBeenCalled();
  });

  it("blocks explicit blockedDomains", async () => {
    globalThis.fetch = vi.fn();

    const api = createClient({
      baseURL: "https://safe.example.com",
      blockedDomains: ["bad.example.com"],
    });

    await expect(api.get("https://bad.example.com/")).rejects.toMatchObject({
      code: "SECURITY_ERROR",
    });
  });

  it("blockPrivateIPs blocks literal loopback IPv4", async () => {
    globalThis.fetch = vi.fn();

    const api = createClient({
      baseURL: "https://api.example.com",
      blockPrivateIPs: true,
    });

    await expect(api.get("http://127.0.0.1:8080/")).rejects.toMatchObject({
      code: "SECURITY_ERROR",
    });
  });

  it("blockPrivateIPs blocks 10.0.0.0/8", () => {
    expect(isPrivateOrLocalHost("10.0.0.1")).toBe(true);
  });

  it("assertUrlSafe throws on file: protocol", () => {
    expect(() => assertUrlSafe("file:///etc/passwd", {})).toThrow(VoltFetchError);
  });

  it("redirect strips Authorization on cross-origin hop", async () => {
    const calls: string[] = [];
    globalThis.fetch = vi.fn().mockImplementation((url: string, _init: RequestInit) => {
      calls.push(String(url));
      if (String(url).includes("a.com")) {
        return Promise.resolve(
          new Response(null, {
            status: 302,
            headers: { Location: "https://b.com/next" },
          })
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
      baseURL: "https://a.com",
      auth: { bearer: "secret" },
      followRedirects: true,
      maxRedirects: 5,
    });

    await api.get("/start");
    expect(calls[0]).toContain("a.com");
    expect(calls[1]).toContain("b.com");
    const secondInit = (fetch as ReturnType<typeof vi.fn>).mock.calls[1]![1] as RequestInit;
    const h = secondInit.headers;
    const auth =
      h instanceof Headers
        ? h.get("authorization")
        : (h as Record<string, string>)?.["authorization"];
    expect(auth).toBeUndefined();
  });
});
