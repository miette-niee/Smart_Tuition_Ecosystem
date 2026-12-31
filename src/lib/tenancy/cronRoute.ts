import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { forEachActiveBranch } from "@/lib/tenancy/branchRunner";
import { notifyCronFailure, pingCronHeartbeat } from "@/lib/monitoring/cronAlert";
import { branchUnreachable, cronFailed } from "@/services/notifications/alerts";
import { recordCronRun } from "@/services/notifications/cronHeartbeat";

export interface BranchedCronOptions<T> {
  name: string;
  work: () => Promise<T>;
  changed?: (result: T) => boolean;
}

const UNREACHABLE_PATTERNS = [
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ENOTFOUND",
  "Can't reach database server",
];

const CREDENTIAL_PATTERN = /\b[a-z+]+:\/\/[^\s@]*@[^\s]*/gi;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function redactedMessage(error: unknown): string {
  return errorMessage(error).replace(CREDENTIAL_PATTERN, "[redacted]").slice(0, 300);
}

function isUnreachable(error: unknown): boolean {
  const message = errorMessage(error);
  return UNREACHABLE_PATTERNS.some((pattern) => message.includes(pattern));
}

function isAuthorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  const expected = Buffer.from(secret);
  const given = Buffer.from(provided);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function createBranchedCronRoute<T>(options: BranchedCronOptions<T>) {
  return async function handler(request: Request): Promise<Response> {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      return Response.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
    }
    if (!isAuthorized(request, secret)) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }

    let results;
    try {
      results = await forEachActiveBranch(options.work);
    } catch (error) {
      console.error(`${options.name} cron could not enumerate branches:`, error);
      await notifyCronFailure(options.name, error);
      await cronFailed({
        job: options.name,
        message: redactedMessage(error),
        at: new Date().toISOString().slice(0, 13),
      });
      return Response.json({ error: "Internal error." }, { status: 500 });
    }

    const failed = results.filter((r) => !r.ok);
    for (const failure of failed) {
      console.error(`${options.name} cron failed for branch ${failure.slug}:`, failure.error);
      await notifyCronFailure(`${options.name} (${failure.slug})`, failure.error);
      const at = new Date().toISOString().slice(0, 13);
      await cronFailed({ job: `${options.name} (${failure.slug})`, message: redactedMessage(failure.error), at });
      if (isUnreachable(failure.error)) {
        await branchUnreachable({ slug: failure.slug, job: options.name, at });
      }
    }

    const anyChanged = results.some(
      (r) => r.ok && (options.changed ? options.changed(r.value as T) : true),
    );
    if (anyChanged) revalidatePath("/", "layout");

    if (failed.length < results.length) await recordCronRun(options.name);
    await pingCronHeartbeat();

    return Response.json(
      {
        job: options.name,
        branchCount: results.length,
        succeeded: results.length - failed.length,
        failed: failed.length,
        branches: results.map((r) =>
          r.ok
            ? { branch: r.slug, ok: true, result: r.value }
            : { branch: r.slug, ok: false, error: r.error },
        ),
      },
      { status: failed.length > 0 ? 500 : 200 },
    );
  };
}
