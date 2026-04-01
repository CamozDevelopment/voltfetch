import { executeRequest, type ExecuteDeps } from "./core/request.js";
import type {
  ClientConfig,
  Hooks,
  Interceptors,
  MergedRequestOptions,
  RequestOptions,
  VoltFetchClient,
} from "./types.js";
import { createMemoryCache, DEFAULT_CACHE_TTL_MS, type MemoryCacheStore } from "./utils/cache.js";
import { RequestDedupe } from "./utils/dedupe.js";
import { mergeClientConfig, mergeHooks } from "./utils/merge.js";

function interceptorsToHooks(i?: Interceptors): Hooks | undefined {
  if (!i) return undefined;
  const has =
    (i.request?.length ?? 0) + (i.response?.length ?? 0) + (i.error?.length ?? 0) > 0;
  if (!has) return undefined;
  return {
    onRequest: [...(i.request ?? [])],
    onResponse: [...(i.response ?? [])],
    onError: [...(i.error ?? [])],
  };
}

function toMerged(
  c: ClientConfig & { url: string; method?: string }
): MergedRequestOptions {
  const method = (c.method ?? "GET").toUpperCase();
  return {
    ...c,
    timeout: c.timeout ?? 0,
    retries: c.retries ?? 0,
    retryDelay: c.retryDelay ?? 300,
    parseJson: c.parseJson ?? true,
    throwOnHTTPError: c.throwOnHTTPError ?? true,
    followRedirects: c.followRedirects ?? true,
    maxRedirects: c.maxRedirects ?? 10,
    dedupe: c.dedupe ?? false,
    blockPrivateIPs: c.blockPrivateIPs ?? false,
    cache: c.cache ?? false,
    cacheTTL: c.cacheTTL ?? DEFAULT_CACHE_TTL_MS,
    method,
    url: c.url,
  };
}

/**
 * Normalize client config: instance interceptors are folded into `hooks` so they never reach merge as a separate field.
 */
function normalizeClientConfig(config: ClientConfig): ClientConfig {
  const { interceptors, hooks, ...rest } = config;
  const fromInterceptors = interceptorsToHooks(interceptors);
  return {
    ...rest,
    hooks: mergeHooks(fromInterceptors, hooks),
  };
}

export function createClient(config: ClientConfig = {}): VoltFetchClient {
  const staticConfig = normalizeClientConfig(config);
  let cacheStore: MemoryCacheStore | undefined =
    staticConfig.cache === "memory" ? createMemoryCache() : undefined;
  const deduper = new RequestDedupe();
  const defaultFetchImpl = staticConfig.fetch ?? globalThis.fetch.bind(globalThis);

  const run = <T>(opts: RequestOptions & { url: string; method?: string }): Promise<T> => {
    const mergedConfig = mergeClientConfig(staticConfig, opts);
    const merged = toMerged({
      ...mergedConfig,
      url: opts.url,
      method: opts.method ?? mergedConfig.method ?? "GET",
    });
    if (merged.cache === "memory" && !cacheStore) {
      cacheStore = createMemoryCache();
    }
    const deps: ExecuteDeps = {
      fetchImpl: merged.fetch ?? defaultFetchImpl,
      cacheStore: merged.cache === "memory" ? cacheStore : undefined,
      deduper,
    };
    return executeRequest<T>(merged, deps);
  };

  const client: VoltFetchClient = {
    get: <T>(url: string, options?: RequestOptions) =>
      run<T>({ ...options, url, method: "GET" }),

    post: <T>(url: string, body?: unknown, options?: RequestOptions) =>
      run<T>({ ...options, url, method: "POST", body }),

    put: <T>(url: string, body?: unknown, options?: RequestOptions) =>
      run<T>({ ...options, url, method: "PUT", body }),

    patch: <T>(url: string, body?: unknown, options?: RequestOptions) =>
      run<T>({ ...options, url, method: "PATCH", body }),

    delete: <T>(url: string, options?: RequestOptions) =>
      run<T>({ ...options, url, method: "DELETE" }),

    head: (url: string, options?: RequestOptions) =>
      run<Response>({
        ...options,
        url,
        method: "HEAD",
        parseAs: "raw",
        parseJson: options?.parseJson ?? false,
      }),

    options: (url: string, options?: RequestOptions) =>
      run<Response>({
        ...options,
        url,
        method: "OPTIONS",
        parseAs: "raw",
        parseJson: options?.parseJson ?? false,
      }),

    request: <T>(options: RequestOptions & { url: string }) => run<T>(options),

    get cacheStore() {
      return cacheStore;
    },
  };

  return client;
}
