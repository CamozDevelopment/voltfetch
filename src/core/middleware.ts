import type { ErrorContext, RequestContext, ResponseContext } from "../types.js";

export async function runOnRequest(hooks: RequestContext["options"]["hooks"], ctx: RequestContext): Promise<void> {
  for (const fn of hooks?.onRequest ?? []) {
    await fn(ctx);
  }
}

export async function runOnResponse(hooks: RequestContext["options"]["hooks"], ctx: ResponseContext): Promise<void> {
  for (const fn of hooks?.onResponse ?? []) {
    await fn(ctx);
  }
}

export async function runOnError(hooks: RequestContext["options"]["hooks"], ctx: ErrorContext): Promise<void> {
  for (const fn of hooks?.onError ?? []) {
    await fn(ctx);
  }
}
