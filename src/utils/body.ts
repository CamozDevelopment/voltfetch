import { mergeHeadersInit } from "./headers.js";

const JSON_MIME = "application/json";

export interface PreparedBody {
  body: BodyInit | null | undefined;
  headers: Record<string, string>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/** Remove undefined values recursively from plain objects (for JSON bodies). */
export function stripUndefinedDeep(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((x) => stripUndefinedDeep(x));
  }
  if (value instanceof Date) return value;
  if (!isPlainObject(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (v === undefined) continue;
    const next = stripUndefinedDeep(v);
    if (next !== undefined) out[k] = next;
  }
  return out;
}

/**
 * Prepare fetch body and any derived headers (Content-Type for JSON).
 * GET/HEAD should not send a body — caller must skip.
 */
export function prepareBody(
  body: unknown,
  existingHeaders: Record<string, string>,
  opts?: { stripUndefined?: boolean }
): PreparedBody {
  const headers: Record<string, string> = {};

  if (body === undefined || body === null) {
    return { body: undefined, headers };
  }

  if (typeof body === "string") {
    if (!hasContentType(existingHeaders)) {
      headers["content-type"] = "text/plain;charset=UTF-8";
    }
    return { body, headers };
  }

  if (typeof FormData !== "undefined" && body instanceof FormData) {
    return { body, headers };
  }

  if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
    if (!hasContentType(existingHeaders)) {
      headers["content-type"] = "application/x-www-form-urlencoded;charset=UTF-8";
    }
    return { body, headers };
  }

  if (typeof Blob !== "undefined" && body instanceof Blob) {
    return { body, headers };
  }

  if (body instanceof ArrayBuffer) {
    return { body: body, headers };
  }

  if (ArrayBuffer.isView(body)) {
    return { body: body as BodyInit, headers };
  }

  if (typeof body === "object") {
    if (!hasContentType(existingHeaders)) {
      headers["content-type"] = `${JSON_MIME};charset=UTF-8`;
    }
    const payload =
      opts?.stripUndefined && isPlainObject(body) ? stripUndefinedDeep(body) : body;
    return { body: JSON.stringify(payload), headers };
  }

  return { body: String(body), headers };
}

function hasContentType(h: Record<string, string>): boolean {
  return "content-type" in h;
}

export function mergePreparedHeaders(
  base: Record<string, string>,
  fromBody: Record<string, string>
): Record<string, string> {
  return mergeHeadersInit(base, fromBody);
}
