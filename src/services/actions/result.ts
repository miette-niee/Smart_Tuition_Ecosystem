import { Prisma } from "@prisma/client";
import { AuthorizationError } from "@/middleware/auth/guards";
import { logError } from "@/services/errorLog";

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function ok(message?: string): ActionResult {
  return { ok: true, message };
}

export function fail(
  error: string,
  fieldErrors?: Record<string, string>,
): ActionResult {
  return { ok: false, error, fieldErrors };
}

export function firstErrors(
  fieldErrors: Record<string, string[] | undefined>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(fieldErrors)
      .filter(([, messages]) => messages && messages.length > 0)
      .map(([field, messages]) => [field, messages![0]]),
  );
}

function isDuplicateEnrolment(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002" &&
    error.meta?.modelName === "Enrolment"
  );
}

export async function guarded(
  run: () => Promise<ActionResult>,
): Promise<ActionResult> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return fail(error.message);
    }
    if (isDuplicateEnrolment(error)) {
      return fail("Already enrolled in that class. Refresh the page to see it.");
    }
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string" &&
      (error as { digest: string }).digest.startsWith("NEXT_")
    ) {
      throw error;
    }
    console.error(error);
    await logError(error, { source: "action" });
    return fail("Could not save that. Try again, or contact the center if it keeps failing.");
  }
}
