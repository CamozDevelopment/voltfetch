import { VoltFetchError } from "../errors.js";
import type { MergedRequestOptions, RequestContext } from "../types.js";
import { buildAuthHeaders } from "../utils/auth.js";
import { mergePreparedHeaders, prepareBody } from "../utils/body.js";
import { DEFAULT_CACHE_TTL_MS, buildCacheKey, type MemoryCacheStore } from "../utils/cache.js";
import { delay } from "../utils/delay.js";
import type { RequestDedupe } from "../utils/dedupe.js";
import { headersRecordToInit, mergeHeadersInit, sanitizeHeadersForRedirect } from "../utils/headers.js";
import { isIdempotentMethod, methodAllowsBody } from "../utils/method.js";
import { computeRetryDelayMs, parseRetryAfter, resolveRetryDecision } from "../utils/retry.js";
import { assertUrlSafe } from "./security.js";
import { resolveRedirectUrl, resolveUrl, sameOrigin } from "../utils/url.js";
import { createTimeoutSignal } from "../utils/timeout.js";
import { runOnError, runOnRequest, runOnResponse } from "./middleware.js";
import { parseBody } from "./response.js";

export interface ExecuteDeps {
  fetchImpl: typeof fetch;
  cacheStore?: MemoryCacheStore;
  deduper?: RequestDedupe;
}

function defaultValidateStatus(status: number): boolean {
  return status >= 200 && status < 300;
}

async function fetchOnce(
  startUrl: string,
  init: RequestInit,
  options: MergedRequestOptions,
  fetchImpl: typeof fetch
): Promise<Response> {
  if (!options.followRedirects) {
    assertUrlSafe(startUrl, options);
    return await fetchImpl(startUrl, { ...init, redirect: "error" });
  }

  let currentUrl = startUrl;
  let redirects = 0;
  let workingInit: RequestInit = { ...init };

  for (;;) {
    assertUrlSafe(currentUrl, options);
    const res = await fetchImpl(currentUrl, { ...workingInit, redirect: "manual" });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) {
        res.body?.cancel?.();
        throw new VoltFetchError("Redirect response without Location header", {
          code: "REDIRECT_ERROR",
          url: currentUrl,
          status: res.status,
          response: res,
        });
      }
      if (redirects >= options.maxRedirects) {
        res.body?.cancel?.();
        throw new VoltFetchError("Maximum redirect count exceeded", {
          code: "REDIRECT_ERROR",
          url: currentUrl,
          status: res.status,
          response: res,
        });
      }
      redirects++;
      const nextUrl = resolveRedirectUrl(currentUrl, loc);
      const stripAuth = !sameOrigin(currentUrl, nextUrl);
      const headerMap = mergeHeadersInit(workingInit.headers);
      const sanitized = sanitizeHeadersForRedirect(headerMap, stripAuth);
      workingInit = { ...workingInit, headers: headersRecordToInit(sanitized) };
      res.body?.cancel?.();
      currentUrl = nextUrl;
      continue;
    }

    return res;
  }
}

function isTimeoutAbort(e: unknown): boolean {
  if (!(e instanceof DOMException)) return false;
  if (e.name === "TimeoutError") return true;
  if (e.name === "AbortError" && e.message.toLowerCase().includes("timeout")) return true;
  return false;
}

export async function executeRequest<T>(options: MergedRequestOptions, deps: ExecuteDeps): Promise<T> {
  const effectiveDeps: ExecuteDeps = {
    ...deps,
    fetchImpl: options.fetch ?? deps.fetchImpl,
  };

  const url = resolveUrl(options.baseURL, options.url, {
    defaultQuery: options.defaultQuery,
    query: options.query,
    params: options.params,
    paramsSerializer: options.paramsSerializer,
  });
  assertUrlSafe(url, options);

  const method = (options.method ?? "GET").toUpperCase();
  let headerMap = mergeHeadersInit(options.headers, buildAuthHeaders(options.auth));

  const payload = options.body !== undefined ? options.body : options.data;

  let bodyInit: BodyInit | undefined;
  if (methodAllowsBody(method)) {
    const prepared = prepareBody(payload, headerMap, {
      stripUndefined: options.jsonStripUndefined,
    });
    headerMap = mergePreparedHeaders(headerMap, prepared.headers);
    bodyInit = prepared.body ?? undefined;
  } else if (payload !== undefined && payload !== null) {
    throw new VoltFetchError("Request body is not allowed for this method", {
      code: "SECURITY_ERROR",
      method,
      url,
    });
  }

  const metadata: Record<string, unknown> = { ...(options.metadata ?? {}) };

  const initBase: RequestInit = {
    method,
    body: bodyInit,
    credentials: options.credentials,
    mode: options.mode,
  };

  const requestCtx: RequestContext = {
    options,
    url,
    init: { ...initBase, headers: headersRecordToInit(headerMap) },
    metadata,
  };

  await runOnRequest(options.hooks, requestCtx);

  headerMap = mergeHeadersInit(
    headerMap,
    mergeHeadersInit(requestCtx.init.headers),
    mergeHeadersInit(requestCtx.options.headers)
  );
  requestCtx.init.headers = headersRecordToInit(headerMap);

  const canDedupe =
    options.dedupe === true && method === "GET" && !options.signal?.aborted;

  const canCache =
    options.cache === "memory" &&
    method === "GET" &&
    deps.cacheStore !== undefined &&
    !options.signal?.aborted;

  const cacheKey =
    canCache || canDedupe ? buildCacheKey(method, url, headerMap) : "";

  if (canCache && deps.cacheStore) {
    const hit = deps.cacheStore.get(cacheKey);
    if (hit !== undefined) {
      return hit as T;
    }
  }

  const run = (): Promise<T> =>
    executeWithRetries<T>(
      requestCtx,
      headerMap,
      initBase,
      url,
      method,
      effectiveDeps,
      cacheKey,
      canCache
    );

  if (canDedupe && deps.deduper) {
    return deps.deduper.wrap(cacheKey, run) as Promise<T>;
  }

  return run();
}

async function executeWithRetries<T>(
  ctx: RequestContext,
  headerMap: Record<string, string>,
  initBase: RequestInit,
  startUrl: string,
  method: string,
  deps: ExecuteDeps,
  cacheKey: string,
  canCache: boolean
): Promise<T> {
  const maxAttempts = Math.max(0, ctx.options.retries) + 1;
  const validate = ctx.options.validateStatus ?? defaultValidateStatus;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { signal, cancel } = createTimeoutSignal(ctx.options.timeout ?? 0, ctx.options.signal ?? null);
    const init: RequestInit = {
      ...initBase,
      headers: headersRecordToInit(headerMap),
      signal,
    };

    try {
      const response = await fetchOnce(startUrl, init, ctx.options, deps.fetchImpl);

      const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
      const shouldRetryHttp =
        attempt < maxAttempts &&
        isIdempotentMethod(method, ctx.options.idempotent) &&
        resolveRetryDecision(ctx.options.retryOn, null, response);

      if (shouldRetryHttp) {
        response.body?.cancel?.();
        const wait = computeRetryDelayMs({
          attempt: attempt + 1,
          baseDelay: ctx.options.retryDelay,
          retryAfterMs,
          useExponentialBackoff: true,
          jitterRatio: 0.2,
        });
        cancel();
        await delay(wait);
        continue;
      }

      const resCtx = { request: ctx, response, attempt };
      await runOnResponse(ctx.options.hooks, resCtx);

      const ok = validate(response.status);
      if (!ok && ctx.options.throwOnHTTPError) {
        let errData: unknown;
        try {
          const errParse = ctx.options.parseJson ? "json" : "text";
          errData = await parseBody<unknown>(
            response,
            errParse,
            ctx.options.parseJson,
            ctx.options.maxResponseSize
          );
        } catch {
          errData = undefined;
        }
        throw new VoltFetchError(`HTTP ${response.status}`, {
          code: "HTTP_ERROR",
          status: response.status,
          data: errData,
          url: startUrl,
          method,
          attempt,
          response,
        });
      }

      const parsed = await parseBody<T>(
        response,
        ctx.options.parseAs,
        ctx.options.parseJson,
        ctx.options.maxResponseSize
      );

      if (canCache && deps.cacheStore && method === "GET" && ctx.options.cache === "memory") {
        const ttl = ctx.options.cacheTTL ?? DEFAULT_CACHE_TTL_MS;
        deps.cacheStore.set(cacheKey, parsed, ttl);
      }

      cancel();
      return parsed as T;
    } catch (e) {
      cancel();
      lastError = e;

      const errCtx = {
        request: ctx,
        error: e,
        attempt,
        response: null,
      };
      await runOnError(ctx.options.hooks, errCtx);

      if (e instanceof VoltFetchError && e.code === "RESPONSE_SIZE_EXCEEDED") {
        throw e;
      }
      if (e instanceof VoltFetchError && e.code === "SECURITY_ERROR") {
        throw e;
      }
      if (e instanceof VoltFetchError && e.code === "REDIRECT_ERROR") {
        throw e;
      }
      if (e instanceof VoltFetchError && e.code === "HTTP_ERROR") {
        throw e;
      }

      const userAbort = ctx.options.signal?.aborted;
      const isAbort = e instanceof DOMException && e.name === "AbortError";
      const timedOut = isTimeoutAbort(e);

      if (isAbort && userAbort && !timedOut) {
        throw new VoltFetchError(e.message || "Request aborted", {
          code: "ABORT",
          cause: e,
          url: startUrl,
          method,
          attempt,
        });
      }

      const transient =
        timedOut ||
        (e instanceof TypeError && !isAbort) ||
        (e instanceof VoltFetchError &&
          (e.code === "NETWORK_ERROR" || e.code === "TIMEOUT"));

      const errForPolicy =
        timedOut
          ? new VoltFetchError("Request timed out", {
              code: "TIMEOUT",
              cause: e,
              url: startUrl,
              method,
              attempt,
            })
          : e instanceof VoltFetchError
            ? e
            : VoltFetchError.fromUnknown(e, { url: startUrl, method, attempt });

      if (
        attempt < maxAttempts &&
        isIdempotentMethod(method, ctx.options.idempotent) &&
        resolveRetryDecision(ctx.options.retryOn, errForPolicy, null)
      ) {
        const wait = computeRetryDelayMs({
          attempt: attempt + 1,
          baseDelay: ctx.options.retryDelay,
          useExponentialBackoff: true,
          jitterRatio: 0.2,
        });
        await delay(wait);
        continue;
      }

      if (transient && !(e instanceof VoltFetchError)) {
        if (timedOut) {
          throw errForPolicy;
        }
        throw new VoltFetchError(errForPolicy.message, {
          code: "NETWORK_ERROR",
          cause: e,
          url: startUrl,
          method,
          attempt,
        });
      }

      throw errForPolicy;
    }
  }

  throw VoltFetchError.fromUnknown(lastError, { url: startUrl, method });
}
