import type { QueryInput } from "./utils/url.js";

/** HTTP methods supported by the client convenience methods */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** How to parse the response body */
export type ParseAs = "json" | "text" | "blob" | "arrayBuffer" | "formData" | "raw";

export type CacheMode = false | "memory";

export interface AuthOptions {
  bearer?: string;
  basic?: { username: string; password: string };
}

/** Axios-style named interceptors (merged before `hooks` on the same channel). */
export interface Interceptors {
  request?: Array<(ctx: RequestContext) => void | Promise<void>>;
  response?: Array<(ctx: ResponseContext) => void | Promise<void>>;
  error?: Array<(ctx: ErrorContext) => void | Promise<void>>;
}

/** Per-request and client-level options (request overrides client) */
export interface RequestOptions {
  method?: HttpMethod | string;
  url?: string;
  query?: QueryInput;
  /** Axios-compatible alias for query params (merged after `query`). */
  params?: QueryInput;
  body?: unknown;
  /** Axios-compatible request payload alias; used when `body` is undefined. */
  data?: unknown;
  headers?: HeadersInit;
  timeout?: number;
  retries?: number;
  retryDelay?: number | ((attempt: number) => number);
  retryOn?: number[] | ((error: unknown, response?: Response | null) => boolean);
  cache?: CacheMode;
  cacheTTL?: number;
  dedupe?: boolean;
  parseAs?: ParseAs;
  parseJson?: boolean;
  signal?: AbortSignal;
  auth?: AuthOptions;
  /** Allow retries for non-idempotent methods when true */
  idempotent?: boolean;
  metadata?: Record<string, unknown>;
  throwOnHTTPError?: boolean;
  validateStatus?: (status: number) => boolean;
  credentials?: RequestCredentials;
  mode?: RequestMode;
  hooks?: Hooks;
  /** Custom query string for merged params (axios `paramsSerializer`). */
  paramsSerializer?: (merged: QueryInput) => string;
  /** Strip `undefined` keys recursively from plain JSON objects before stringify. */
  jsonStripUndefined?: boolean;
}

export interface Hooks {
  onRequest?: Array<(ctx: RequestContext) => void | Promise<void>>;
  onResponse?: Array<(ctx: ResponseContext) => void | Promise<void>>;
  onError?: Array<(ctx: ErrorContext) => void | Promise<void>>;
}

/** Client configuration (defaults for all requests) */
export interface ClientConfig extends RequestOptions {
  baseURL?: string;
  defaultQuery?: QueryInput;
  allowedDomains?: string[];
  blockedDomains?: string[];
  blockPrivateIPs?: boolean;
  maxResponseSize?: number;
  followRedirects?: boolean;
  maxRedirects?: number;
  hooks?: Hooks;
  /**
   * Custom `fetch` implementation (testing, proxies, non-standard runtimes).
   * Per-request override wins. Defaults to `globalThis.fetch`.
   */
  fetch?: typeof fetch;
  /** Instance interceptors; run before `hooks.onRequest` / `onResponse` / `onError` respectively. */
  interceptors?: Interceptors;
}

/** Resolved options after merging client config with a single request */
export interface MergedRequestOptions extends ClientConfig {
  timeout: number;
  retries: number;
  retryDelay: number | ((attempt: number) => number);
  parseJson: boolean;
  throwOnHTTPError: boolean;
  followRedirects: boolean;
  maxRedirects: number;
  dedupe: boolean;
  blockPrivateIPs: boolean;
  cache: CacheMode;
  cacheTTL: number;
  method: string;
  url: string;
}

export interface RequestContext {
  options: MergedRequestOptions;
  /** Final URL string after baseURL, path, and query resolution */
  url: string;
  /** Underlying RequestInit passed to fetch (may be mutated by hooks before fetch) */
  init: RequestInit;
  metadata: Record<string, unknown>;
}

export interface ResponseContext {
  request: RequestContext;
  response: Response;
  attempt: number;
}

export interface ErrorContext {
  request: RequestContext;
  error: unknown;
  attempt: number;
  response?: Response | null;
}

/** Public client instance API */
export interface VoltFetchClient {
  get<T = unknown>(url: string, options?: RequestOptions): Promise<T>;
  post<T = unknown>(url: string, body?: unknown, options?: RequestOptions): Promise<T>;
  put<T = unknown>(url: string, body?: unknown, options?: RequestOptions): Promise<T>;
  patch<T = unknown>(url: string, body?: unknown, options?: RequestOptions): Promise<T>;
  delete<T = unknown>(url: string, options?: RequestOptions): Promise<T>;
  head(url: string, options?: RequestOptions): Promise<Response>;
  options(url: string, options?: RequestOptions): Promise<Response>;
  request<T = unknown>(options: RequestOptions & { url: string }): Promise<T>;
  /** Present when client was created with cache: "memory" */
  readonly cacheStore?: VoltFetchMemoryCache;
}

/** In-memory cache API (see createMemoryCache) */
export interface VoltFetchMemoryCache {
  clear(): void;
  delete(key: string): boolean;
  keys(): IterableIterator<string>;
}
