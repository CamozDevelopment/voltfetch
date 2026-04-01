/**
 * Build query string from a record; omits null/undefined; bools as "true"/"false".
 */
export type QueryInput = Record<string, string | number | boolean | null | undefined>;

export function stringifyQuery(q: QueryInput): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(q)) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }
  return params.toString();
}

export function mergeQuery(a?: QueryInput, b?: QueryInput): QueryInput {
  return { ...a, ...b };
}

/** Merge query layers: defaults, then `query`, then `params` (axios-style `params` wins on key clash). */
export function mergeQueryLayers(
  defaultQuery?: QueryInput,
  query?: QueryInput,
  params?: QueryInput
): QueryInput {
  return { ...defaultQuery, ...query, ...params };
}

export interface ResolveUrlOptions {
  defaultQuery?: QueryInput;
  query?: QueryInput;
  /** Axios-compatible name; merged after `query` (wins on duplicate keys). */
  params?: QueryInput;
  /** Custom serializer for the merged query object (axios-style `paramsSerializer`). */
  paramsSerializer?: (merged: QueryInput) => string;
}

/**
 * Resolve path against baseURL. Relative paths require baseURL.
 */
export function resolveUrl(
  baseURL: string | undefined,
  pathOrUrl: string,
  queryOpts?: ResolveUrlOptions
): string {
  const mergedQuery = mergeQueryLayers(queryOpts?.defaultQuery, queryOpts?.query, queryOpts?.params);
  const keys = Object.keys(mergedQuery);
  const qs =
    keys.length === 0
      ? ""
      : queryOpts?.paramsSerializer
        ? queryOpts.paramsSerializer(mergedQuery)
        : stringifyQuery(mergedQuery);

  const absolutePattern = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//;
  const hasSpecialScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(pathOrUrl);

  if (pathOrUrl.startsWith("//")) {
    if (!baseURL) {
      throw new Error("Protocol-relative URL requires an explicit absolute base or use https:// in path");
    }
    const u = new URL(`${new URL(baseURL).protocol}${pathOrUrl}`);
    appendSearchParams(u, qs);
    return u.href;
  }

  if (hasSpecialScheme && absolutePattern.test(pathOrUrl)) {
    const u = new URL(pathOrUrl);
    appendSearchParams(u, qs);
    return u.href;
  }

  if (!baseURL) {
    throw new Error("Relative URL requires baseURL");
  }

  const base = baseURL.endsWith("/") ? baseURL : `${baseURL}/`;
  const path = pathOrUrl.startsWith("/") ? pathOrUrl.slice(1) : pathOrUrl;
  const u = new URL(path, base);
  appendSearchParams(u, qs);
  return u.href;
}

/**
 * Build the final URL string without performing a request (useful for logging, cache keys outside the client, or tests).
 */
export function buildRequestUrl(
  baseURL: string | undefined,
  pathOrUrl: string,
  queryOpts?: ResolveUrlOptions
): string {
  return resolveUrl(baseURL, pathOrUrl, queryOpts);
}

function appendSearchParams(u: URL, qs: string): void {
  if (!qs) return;
  const extra = new URLSearchParams(qs);
  extra.forEach((v, k) => u.searchParams.append(k, v));
}

export function sameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

export function resolveRedirectUrl(current: string, location: string): string {
  return new URL(location, current).href;
}
