export type VoltFetchErrorCode =
  | "TIMEOUT"
  | "NETWORK_ERROR"
  | "SECURITY_ERROR"
  | "HTTP_ERROR"
  | "ABORT"
  | "RESPONSE_SIZE_EXCEEDED"
  | "REDIRECT_ERROR"
  | "UNKNOWN";

export class VoltFetchError extends Error {
  override readonly name = "VoltFetchError";

  readonly code: VoltFetchErrorCode;
  readonly status?: number;
  readonly data?: unknown;
  readonly url?: string;
  readonly method?: string;
  readonly cause?: unknown;
  readonly attempt?: number;
  readonly response?: Response;
  readonly isTimeout: boolean;
  readonly isNetworkError: boolean;
  readonly isAbort: boolean;
  readonly isHTTPError: boolean;

  constructor(
    message: string,
    opts: {
      code: VoltFetchErrorCode;
      status?: number;
      data?: unknown;
      url?: string;
      method?: string;
      cause?: unknown;
      attempt?: number;
      response?: Response;
    } = { code: "UNKNOWN" }
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    this.code = opts.code;
    this.status = opts.status;
    this.data = opts.data;
    this.url = opts.url;
    this.method = opts.method;
    this.cause = opts.cause;
    this.attempt = opts.attempt;
    this.response = opts.response;
    this.isTimeout = opts.code === "TIMEOUT";
    this.isNetworkError = opts.code === "NETWORK_ERROR";
    this.isAbort = opts.code === "ABORT";
    this.isHTTPError = opts.code === "HTTP_ERROR";
  }

  static fromUnknown(
    err: unknown,
    ctx?: { url?: string; method?: string; attempt?: number; response?: Response }
  ): VoltFetchError {
    if (err instanceof VoltFetchError) return err;
    if (err instanceof DOMException && err.name === "AbortError") {
      const msg = err.message.toLowerCase();
      if (msg.includes("timeout") || msg.includes("timed out")) {
        return new VoltFetchError(err.message || "Request timed out", {
          code: "TIMEOUT",
          cause: err,
          ...ctx,
        });
      }
      return new VoltFetchError(err.message || "Request aborted", {
        code: "ABORT",
        cause: err,
        ...ctx,
      });
    }
    if (err instanceof TypeError) {
      return new VoltFetchError(err.message || "Network error", {
        code: "NETWORK_ERROR",
        cause: err,
        ...ctx,
      });
    }
    const msg = err instanceof Error ? err.message : String(err);
    return new VoltFetchError(msg, { code: "UNKNOWN", cause: err, ...ctx });
  }
}
