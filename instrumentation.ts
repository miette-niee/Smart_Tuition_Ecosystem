import type { Instrumentation } from "next";

/**
 * Catches whatever `guarded()` (lib/actions/result.ts) doesn't — an error
 * that escapes all the way out of a Server Component render or a route
 * handler rather than being caught and turned into a fail() result. Runs
 * on the Node.js runtime only; the Edge runtime never reaches here in this
 * app (proxy.ts is the only Edge-eligible file, and it doesn't throw).
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  if (process.env.NEXT_RUNTIME === "edge") return;

  const { logError } = await import("@/services/errorLog");
  await logError(error, { source: "request", path: request.path });
};
