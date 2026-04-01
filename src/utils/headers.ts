/** Merge HeadersInit values into a plain Record (lowercase keys for comparison; fetch is case-insensitive). */
export function mergeHeadersInit(
  ...parts: (HeadersInit | undefined)[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of parts) {
    if (p == null) continue;
    if (p instanceof Headers) {
      p.forEach((v, k) => {
        out[k.toLowerCase()] = v;
      });
    } else if (Array.isArray(p)) {
      for (const [k, v] of p) {
        out[String(k).toLowerCase()] = String(v);
      }
    } else {
      for (const [k, v] of Object.entries(p)) {
        if (v === undefined) continue;
        out[k.toLowerCase()] = String(v);
      }
    }
  }
  return out;
}

export function headersRecordToInit(h: Record<string, string>): HeadersInit {
  return h;
}

/** Remove hop-by-hop and sensitive headers that should not be forwarded across redirects. */
const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
]);

export function sanitizeHeadersForRedirect(
  headers: Record<string, string>,
  stripAuth: boolean
): Record<string, string> {
  const next: Record<string, string> = { ...headers };
  for (const k of Object.keys(next)) {
    if (HOP_BY_HOP.has(k)) delete next[k];
  }
  if (stripAuth) {
    delete next["authorization"];
    delete next["cookie"];
    delete next["proxy-authorization"];
  }
  return next;
}
