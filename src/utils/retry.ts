import { VoltFetchError } from "../errors.js";

export function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const trimmed = header.trim();
  const asNum = Number(trimmed);
  if (!Number.isNaN(asNum) && asNum >= 0) {
    return Math.min(asNum * 1000, 24 * 60 * 60 * 1000);
  }
  const date = Date.parse(trimmed);
  if (!Number.isNaN(date)) {
    const ms = date - Date.now();
    return ms > 0 ? Math.min(ms, 24 * 60 * 60 * 1000) : 0;
  }
  return undefined;
}

/** Default: retry 5xx responses and transport failures (network / timeout), not 4xx. */
export function defaultRetryOn(error: unknown, response?: Response | null): boolean {
  if (response != null) {
    return response.status >= 500 && response.status < 600;
  }
  if (error instanceof VoltFetchError) {
    return error.code === "NETWORK_ERROR" || error.code === "TIMEOUT";
  }
  return false;
}

export function resolveRetryDecision(
  retryOn: number[] | ((error: unknown, response?: Response | null) => boolean) | undefined,
  error: unknown,
  response: Response | null
): boolean {
  if (retryOn === undefined) {
    return defaultRetryOn(error, response);
  }
  if (Array.isArray(retryOn)) {
    return response != null && retryOn.includes(response.status);
  }
  return retryOn(error, response);
}

export function computeRetryDelayMs(opts: {
  attempt: number;
  baseDelay: number | ((attempt: number) => number);
  retryAfterMs?: number;
  useExponentialBackoff: boolean;
  jitterRatio: number;
}): number {
  let base: number;
  if (typeof opts.baseDelay === "function") {
    base = opts.baseDelay(opts.attempt);
  } else {
    base = opts.baseDelay;
  }
  if (opts.useExponentialBackoff) {
    const exp = Math.max(0, opts.attempt - 2);
    base = base * Math.pow(2, exp);
  }
  if (opts.retryAfterMs !== undefined) {
    base = Math.max(base, opts.retryAfterMs);
  }
  const jitter = opts.jitterRatio > 0 ? base * opts.jitterRatio * Math.random() : 0;
  return Math.floor(base + jitter);
}
