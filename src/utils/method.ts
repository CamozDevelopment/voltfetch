const IDEMPOTENT = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE", "TRACE"]);

export function isIdempotentMethod(method: string, explicit?: boolean): boolean {
  if (explicit === true) return true;
  return IDEMPOTENT.has(method.toUpperCase());
}

export function methodAllowsBody(method: string): boolean {
  const m = method.toUpperCase();
  return m !== "GET" && m !== "HEAD";
}
