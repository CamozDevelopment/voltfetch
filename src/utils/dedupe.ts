import { buildCacheKey } from "./cache.js";

export class RequestDedupe {
  private readonly inflight = new Map<string, Promise<unknown>>();

  getKey(method: string, url: string, headers: Record<string, string>): string {
    return buildCacheKey(method, url, headers);
  }

  wrap<T>(key: string, factory: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }
    const p = factory().finally(() => {
      this.inflight.delete(key);
    }) as Promise<T>;
    this.inflight.set(key, p);
    return p;
  }

  clear(): void {
    this.inflight.clear();
  }
}
