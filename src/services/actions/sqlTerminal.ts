"use server";

import { Role, type SqlTerminalQuery } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { AuthorizationError, requireRoleForAction } from "@/middleware/auth/guards";
import { runReadOnlySql, validateReadOnlySql, type SqlRunResult } from "@/services/sqlTerminal";
import { runAiSqlHelp, SqlGenerationError } from "@/services/ai/sqlHelper";
import { sqlWriteBlocked } from "@/services/notifications/alerts";

export type SqlQueryResult =
  | ({ ok: true; historyEntry: SqlTerminalQuery } & SqlRunResult)
  | { ok: false; error: string; historyEntry?: SqlTerminalQuery };

const AI_HELP_PREFIX = /^@aihelp\b/i;

/**
 * A query starting with "@aihelp" is routed to the text-to-SQL helper
 * instead of run as literal SQL — the generated query still goes through
 * the same read-only pipeline and lands in the same result shape, so the
 * results table and audit trail don't need to know which path produced it.
 */
export async function runSqlQuery(
  _prev: SqlQueryResult | null,
  formData: FormData,
): Promise<SqlQueryResult> {
  let admin;
  try {
    admin = await requireRoleForAction(Role.SYSTEM_ADMIN);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof AuthorizationError ? error.message : "You do not have permission to do that.",
    };
  }

  const input = String(formData.get("query") ?? "");
  const startedAt = Date.now();

  if (AI_HELP_PREFIX.test(input.trim())) {
    const question = input.trim().replace(AI_HELP_PREFIX, "").trim();
    if (!question) {
      return { ok: false, error: "Ask a question after @aihelp." };
    }

    try {
      const { result, sql } = await runAiSqlHelp(admin, question);
      const historyEntry = await prisma.sqlTerminalQuery.create({
        data: {
          userId: admin.id,
          userEmail: admin.email,
          query: `-- Ask AI: ${question}\n${sql}`,
          success: true,
          rowCount: result.rowCount,
          durationMs: Date.now() - startedAt,
        },
      });
      return { ok: true, ...result, historyEntry };
    } catch (error) {
      const message =
        error instanceof AuthorizationError || error instanceof SqlGenerationError || error instanceof Error
          ? error.message
          : "The AI assistant couldn't answer that.";
      const historyEntry = await prisma.sqlTerminalQuery.create({
        data: {
          userId: admin.id,
          userEmail: admin.email,
          query: `-- Ask AI: ${question}`,
          success: false,
          error: message,
          durationMs: Date.now() - startedAt,
        },
      });
      return { ok: false, error: message, historyEntry };
    }
  }

  const validationError = validateReadOnlySql(input);
  if (validationError) {
    const historyEntry = await prisma.sqlTerminalQuery.create({
      data: {
        userId: admin.id,
        userEmail: admin.email,
        query: input,
        success: false,
        error: validationError,
        durationMs: Date.now() - startedAt,
      },
    });
    await sqlWriteBlocked({
      actorName: admin.name,
      preview: input.trim().slice(0, 120),
      at: new Date().toISOString().slice(0, 16),
    });
    return { ok: false, error: validationError, historyEntry };
  }

  try {
    const result = await runReadOnlySql(input);
    const historyEntry = await prisma.sqlTerminalQuery.create({
      data: {
        userId: admin.id,
        userEmail: admin.email,
        query: input,
        success: true,
        rowCount: result.rowCount,
        durationMs: Date.now() - startedAt,
      },
    });
    return { ok: true, ...result, historyEntry };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The query failed.";
    const historyEntry = await prisma.sqlTerminalQuery.create({
      data: {
        userId: admin.id,
        userEmail: admin.email,
        query: input,
        success: false,
        error: message,
        durationMs: Date.now() - startedAt,
      },
    });
    return { ok: false, error: message, historyEntry };
  }
}
