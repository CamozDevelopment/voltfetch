import type { ClientConfig, Hooks, RequestOptions } from "../types.js";
import { mergeHeadersInit } from "./headers.js";

export function mergeClientConfig(base: ClientConfig, override: RequestOptions): ClientConfig {
  const out: ClientConfig = { ...base };
  for (const [key, value] of Object.entries(override) as [keyof RequestOptions, unknown][]) {
    if (value === undefined) continue;
    if (key === "headers" || key === "hooks") continue;
    (out as Record<string, unknown>)[key] = value;
  }
  if (base.headers !== undefined || override.headers !== undefined) {
    out.headers = mergeHeadersInit(base.headers, override.headers);
  }
  if (base.hooks || override.hooks) {
    out.hooks = mergeHooks(base.hooks, override.hooks);
  }
  return out;
}

export function mergeHooks(a?: Hooks, b?: Hooks): Hooks | undefined {
  if (!a && !b) return undefined;
  return {
    onRequest: [...(a?.onRequest ?? []), ...(b?.onRequest ?? [])],
    onResponse: [...(a?.onResponse ?? []), ...(b?.onResponse ?? [])],
    onError: [...(a?.onError ?? []), ...(b?.onError ?? [])],
  };
}
