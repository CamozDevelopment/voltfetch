export interface TimeoutController {
  signal: AbortSignal;
  cancel: () => void;
}

/**
 * Combine user signal with timeout; clears timer on completion or cancel.
 */
export function createTimeoutSignal(
  timeoutMs: number,
  userSignal?: AbortSignal | null
): TimeoutController {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const cancel = (): void => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };

  const onAbort = (): void => {
    cancel();
    if (!controller.signal.aborted) {
      controller.abort(userSignal?.reason);
    }
  };

  if (userSignal) {
    if (userSignal.aborted) {
      controller.abort(userSignal.reason);
      return { signal: controller.signal, cancel };
    }
    userSignal.addEventListener("abort", onAbort, { once: true });
  }

  if (timeoutMs > 0) {
    timer = setTimeout(() => {
      timer = undefined;
      try {
        controller.abort(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
      } catch {
        controller.abort();
      }
    }, timeoutMs);
  }

  const wrappedCancel = (): void => {
    cancel();
    userSignal?.removeEventListener("abort", onAbort);
  };

  return { signal: controller.signal, cancel: wrappedCancel };
}
