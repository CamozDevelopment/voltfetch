import type { AuthOptions } from "../types.js";

/** UTF-8 safe base64 without relying on Node Buffer (edge/browser safe). */
function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  if (typeof btoa === "function") {
    return btoa(binary);
  }
  return fromBinary(binary);
}

function fromBinary(binary: string): string {
  const codes =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  let i = 0;
  for (; i + 2 < binary.length; i += 3) {
    const n = (binary.charCodeAt(i) << 16) | (binary.charCodeAt(i + 1) << 8) | binary.charCodeAt(i + 2);
    out += codes[(n >> 18) & 63] + codes[(n >> 12) & 63] + codes[(n >> 6) & 63] + codes[n & 63];
  }
  const rem = binary.length - i;
  if (rem === 1) {
    const n = binary.charCodeAt(i) << 16;
    out += codes[(n >> 18) & 63] + codes[(n >> 12) & 63] + "==";
  } else if (rem === 2) {
    const n = (binary.charCodeAt(i) << 16) | (binary.charCodeAt(i + 1) << 8);
    out += codes[(n >> 18) & 63] + codes[(n >> 12) & 63] + codes[(n >> 6) & 63] + "=";
  }
  return out;
}

export function buildAuthHeaders(auth: AuthOptions | undefined): Record<string, string> {
  if (!auth) return {};
  const out: Record<string, string> = {};
  if (auth.bearer) {
    out["authorization"] = `Bearer ${auth.bearer}`;
  }
  if (auth.basic) {
    const { username, password } = auth.basic;
    out["authorization"] = `Basic ${utf8ToBase64(`${username}:${password}`)}`;
  }
  return out;
}

/** Alias for {@link buildAuthHeaders} */
export const createAuthHeaders = buildAuthHeaders;
