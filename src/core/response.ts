import { VoltFetchError } from "../errors.js";
import type { ParseAs } from "../types.js";

export async function readBodyWithLimit(
  response: Response,
  maxBytes: number | undefined
): Promise<ArrayBuffer> {
  const cl = response.headers.get("content-length");
  if (maxBytes !== undefined && cl !== null) {
    const n = Number(cl);
    if (!Number.isNaN(n) && n > maxBytes) {
      response.body?.cancel?.();
      throw new VoltFetchError(`Response body exceeds maxResponseSize (${maxBytes} bytes)`, {
        code: "RESPONSE_SIZE_EXCEEDED",
        status: response.status,
        response,
      });
    }
  }

  if (maxBytes === undefined) {
    return await response.arrayBuffer();
  }

  const body = response.body;
  if (!body || typeof body.getReader !== "function") {
    const buf = await response.arrayBuffer();
    if (buf.byteLength > maxBytes) {
      throw new VoltFetchError(`Response body exceeds maxResponseSize (${maxBytes} bytes)`, {
        code: "RESPONSE_SIZE_EXCEEDED",
        status: response.status,
        response,
      });
    }
    return buf;
  }

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new VoltFetchError(`Response body exceeds maxResponseSize (${maxBytes} bytes)`, {
            code: "RESPONSE_SIZE_EXCEEDED",
            status: response.status,
            response,
          });
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock?.();
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}

export async function parseBody<T>(
  response: Response,
  parseAs: ParseAs | undefined,
  parseJsonDefault: boolean,
  maxBytes: number | undefined
): Promise<T | Response> {
  if (parseAs === "raw") {
    return response as unknown as T;
  }

  const ct = response.headers.get("content-type") ?? "";
  const looksJson =
    parseJsonDefault &&
    (ct.includes("application/json") ||
      ct.includes("+json") ||
      ct.endsWith("/json"));

  const effective: ParseAs = parseAs ?? (looksJson ? "json" : "text");

  if (effective === "json" || effective === "text" || effective === "arrayBuffer") {
    const buf = await readBodyWithLimit(response, maxBytes);
    if (effective === "arrayBuffer") {
      return buf as T;
    }
    const text = new TextDecoder().decode(buf);
    if (effective === "text") {
      return text as T;
    }
    if (!text.trim()) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch (e) {
      throw new VoltFetchError("Invalid JSON in response", {
        code: "HTTP_ERROR",
        status: response.status,
        data: text,
        cause: e,
        response,
      });
    }
  }

  if (effective === "blob") {
    if (maxBytes !== undefined) {
      const buf = await readBodyWithLimit(response, maxBytes);
      return new Blob([buf], { type: ct || undefined }) as T;
    }
    return (await response.blob()) as T;
  }

  if (effective === "formData") {
    if (maxBytes !== undefined) {
      const buf = await readBodyWithLimit(response, maxBytes);
      const clone = new Response(buf, {
        headers: response.headers,
        status: response.status,
        statusText: response.statusText,
      });
      return (await clone.formData()) as T;
    }
    return (await response.formData()) as T;
  }

  const _exhaustive: never = effective;
  return _exhaustive;
}
