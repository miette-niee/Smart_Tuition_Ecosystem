import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  if (process.env.NEXT_RUNTIME === "edge") return;

  const { logError } = await import("@/services/errorLog");
  await logError(error, { source: "request", path: request.path });
};
