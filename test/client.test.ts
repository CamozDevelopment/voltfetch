import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { buildRequestUrl, createClient, VoltFetchError } from "../src/index.js";

describe("createClient", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("performs GET and parses JSON", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const api = createClient({ baseURL: "https://api.example.com" });
    const data = await api.get<{ id: number }>("/users/me");

    expect(data).toEqual({ id: 1 });
    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/users/me",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("POST serializes object body as JSON", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("{}", { status: 201, headers: { "content-type": "application/json" } })
    );

    const api = createClient({ baseURL: "https://api.example.com" });
    await api.post("/posts", { title: "Hello" });

    const [, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ title: "Hello" }));
    expect((init.headers as Record<string, string>)["content-type"]).toContain("application/json");
  });

  it("parses text when content-type is not JSON", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("plain", { status: 200, headers: { "content-type": "text/plain" } })
    );

    const api = createClient({ baseURL: "https://api.example.com" });
    const text = await api.get<string>("/x");
    expect(text).toBe("plain");
  });

  it("respects parseAs override", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ a: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const api = createClient({ baseURL: "https://api.example.com" });
    const raw = await api.get("/x", { parseAs: "text" });
    expect(raw).toBe('{"a":1}');
  });

  it("returns raw Response for parseAs raw", async () => {
    const res = new Response("ok", { status: 200 });
    globalThis.fetch = vi.fn().mockResolvedValue(res);

    const api = createClient({ baseURL: "https://api.example.com" });
    const out = await api.request<Response>({ url: "/x", parseAs: "raw" });
    expect(out).toBe(res);
  });

  it("throws VoltFetchError on HTTP error when throwOnHTTPError", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ err: true }), {
        status: 400,
        headers: { "content-type": "application/json" },
      })
    );

    const api = createClient({ baseURL: "https://api.example.com" });
    await expect(api.get("/bad")).rejects.toMatchObject({
      name: "VoltFetchError",
      code: "HTTP_ERROR",
      status: 400,
    });
  });

  it("validateStatus overrides default success check", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("", { status: 404, headers: { "content-type": "text/plain" } })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      throwOnHTTPError: true,
      validateStatus: () => true,
    });
    await expect(api.get("/missing", { parseAs: "text" })).resolves.toBe("");
  });

  it("merges defaultQuery and per-request query", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("[]", { status: 200, headers: { "content-type": "application/json" } })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      defaultQuery: { a: 1, b: false },
    });
    await api.get("/items", { query: { b: true, c: "x" } });

    const [url] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(String(url)).toContain("a=1");
    expect(String(url)).toContain("b=true");
    expect(String(url)).toContain("c=x");
  });

  it("runs onRequest hooks", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("{}", { status: 200, headers: { "content-type": "application/json" } })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      hooks: {
        onRequest: [
          async (ctx) => {
            ctx.init.headers = {
              ...((ctx.init.headers as Record<string, string>) ?? {}),
              "x-test": "1",
            };
          },
        ],
      },
    });
    await api.get("/z");
    const [, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect((init.headers as Record<string, string>)["x-test"]).toBe("1");
  });

  it("normalizes errors with VoltFetchError.fromUnknown", () => {
    const e = VoltFetchError.fromUnknown(new TypeError("fail"));
    expect(e.code).toBe("NETWORK_ERROR");
  });

  it("maxResponseSize rejects oversized Content-Length", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("x", {
        status: 200,
        headers: { "content-length": "999999", "content-type": "text/plain" },
      })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      maxResponseSize: 10,
    });

    await expect(api.get("/big", { parseAs: "text" })).rejects.toMatchObject({
      code: "RESPONSE_SIZE_EXCEEDED",
    });
  });

  it("maxRedirects 0 rejects redirect response", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { Location: "https://api.example.com/next" },
      })
    );

    const api = createClient({
      baseURL: "https://api.example.com",
      followRedirects: true,
      maxRedirects: 0,
    });

    await expect(api.get("/r")).rejects.toMatchObject({ code: "REDIRECT_ERROR" });
  });

  it("uses custom fetch from createClient", async () => {
    const myFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    const api = createClient({
      baseURL: "https://api.example.com",
      fetch: myFetch,
    });
    await api.get("/custom-fetch");
    expect(myFetch).toHaveBeenCalledTimes(1);
  });

  it("params overrides query for same keys", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response("{}", { status: 200, headers: { "content-type": "application/json" } })
    );
    const api = createClient({ baseURL: "https://api.example.com" });
    await api.get("/z", { query: { a: 1, b: 2 }, params: { a: 9 } });
    const [url] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(String(url)).toContain("a=9");
    expect(String(url)).toContain("b=2");
  });

  it("uses data as body when body is omitted", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response("{}", { status: 200, headers: { "content-type": "application/json" } })
    );
    const api = createClient({ baseURL: "https://api.example.com" });
    await api.request({ url: "/d", method: "POST", data: { x: 1 } });
    const [, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(init.body).toBe(JSON.stringify({ x: 1 }));
  });

  it("jsonStripUndefined strips undefined from JSON object bodies", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response("{}", { status: 200, headers: { "content-type": "application/json" } })
    );
    const api = createClient({
      baseURL: "https://api.example.com",
      jsonStripUndefined: true,
    });
    await api.post("/p", { a: 1, b: undefined });
    const [, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(init.body).toBe(JSON.stringify({ a: 1 }));
  });

  it("buildRequestUrl merges query layers", () => {
    expect(
      buildRequestUrl("https://api.example.com", "/u", {
        defaultQuery: { a: 1 },
        query: { b: 2 },
        params: { b: 3 },
      })
    ).toBe("https://api.example.com/u?a=1&b=3");
  });

  it("interceptors run before hooks onRequest", async () => {
    const order: string[] = [];
    globalThis.fetch = vi.fn().mockImplementation(() =>
      new Response("{}", { status: 200, headers: { "content-type": "application/json" } })
    );
    const api = createClient({
      baseURL: "https://api.example.com",
      interceptors: {
        request: [async () => void order.push("i")],
      },
      hooks: {
        onRequest: [async () => void order.push("h")],
      },
    });
    await api.get("/order");
    expect(order).toEqual(["i", "h"]);
  });
});
