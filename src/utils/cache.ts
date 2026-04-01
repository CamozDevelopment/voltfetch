import type { VoltFetchMemoryCache } from "../types.js";

interface Entry {
  value: unknown;
  expiresAt: number;
}

/** Default TTL when cacheTTL omitted (5 minutes) */
export const DEFAULT_CACHE_TTL_MS = 300_000;

export class MemoryCacheStore implements VoltFetchMemoryCache {
  private readonly map = new Map<string, Entry>();

  get(key: string): unknown | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (e.expiresAt <= Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    return e.value;
  }

  set(key: string, value: unknown, ttlMs: number): void {
    const expiresAt = Date.now() + Math.max(0, ttlMs);
    this.map.set(key, { value, expiresAt });
  }

  delete(key: string): boolean {
    return this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  *keys(): IterableIterator<string> {
    const now = Date.now();
    for (const [k, e] of this.map) {
      if (e.expiresAt <= now) {
        this.map.delete(k);
        continue;
      }
      yield k;
    }
  }

  /** Prune expired entries (optional periodic hygiene) */
  prune(): void {
    const now = Date.now();
    for (const [k, e] of this.map) {
      if (e.expiresAt <= now) this.map.delete(k);
    }
  }
}

export function createMemoryCache(): MemoryCacheStore {
  return new MemoryCacheStore();
}

/** Stable cache key: method + URL + sorted credential-relevant headers */
export function buildCacheKey(
  method: string,
  url: string,
  headers: Record<string, string>
): string {
  const vary = pickVaryHeaders(headers);
  const varyStr = stableStringifyRecord(vary);
  return `${method.toUpperCase()} ${url} ${varyStr}`;
}

function pickVaryHeaders(h: Record<string, string>): Record<string, string> {
  const keys = ["authorization", "cookie", "accept", "accept-language"] as const;
  const out: Record<string, string> = {};
  for (const k of keys) {
    if (h[k]) out[k] = h[k]!;
  }
  return out;
}

function stableStringifyRecord(o: Record<string, string>): string {
  const keys = Object.keys(o).sort();
  return keys.map((k) => `${k}:${o[k]}`).join("|");
}
