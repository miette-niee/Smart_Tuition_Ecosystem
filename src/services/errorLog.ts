import { headers } from "next/headers";
import { prisma } from "@/models/db/prisma";
import { getSessionUser } from "@/middleware/auth/guards";

const MAX_MESSAGE_LENGTH = 2000;
const MAX_STACK_LENGTH = 8000;

export async function logError(
  error: unknown,
  { source, path }: { source: "action" | "request"; path?: string },
): Promise<void> {
  try {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;

    let resolvedPath = path;
    if (!resolvedPath && source === "action") {
      resolvedPath = (await headers().catch(() => null))?.get("referer") ?? undefined;
    }

    const user = await getSessionUser().catch(() => null);

    await prisma.errorLog.create({
      data: {
        message: message.slice(0, MAX_MESSAGE_LENGTH),
        stack: stack?.slice(0, MAX_STACK_LENGTH),
        path: resolvedPath,
        source,
        userId: user?.id,
        userEmail: user?.email,
        userRole: user?.role,
      },
    });
  } catch (loggingError) {
    console.error("logError failed to record an error:", loggingError, "original error:", error);
  }
}
