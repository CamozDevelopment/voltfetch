export { createClient } from "./client.js";
export { VoltFetchError, type VoltFetchErrorCode } from "./errors.js";
export type {
  AuthOptions,
  CacheMode,
  ClientConfig,
  ErrorContext,
  Hooks,
  HttpMethod,
  Interceptors,
  MergedRequestOptions,
  ParseAs,
  RequestContext,
  RequestOptions,
  ResponseContext,
  VoltFetchClient,
  VoltFetchMemoryCache,
} from "./types.js";
export { buildAuthHeaders, createAuthHeaders } from "./utils/auth.js";
export { createMemoryCache, MemoryCacheStore } from "./utils/cache.js";
export { stripUndefinedDeep } from "./utils/body.js";
export { mergeHooks } from "./utils/merge.js";
export { defaultRetryOn, parseRetryAfter, resolveRetryDecision } from "./utils/retry.js";
export { assertUrlSafe, isPrivateOrLocalHost } from "./core/security.js";
export {
  buildRequestUrl,
  mergeQueryLayers,
  mergeQuery,
  stringifyQuery,
  type QueryInput,
  type ResolveUrlOptions,
} from "./utils/url.js";

import { createClient } from "./client.js";

export default createClient;
