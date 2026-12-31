import Anthropic from "@anthropic-ai/sdk";
import { Role } from "@prisma/client";
import {
  SCHEMA_GUIDE,
  containsBlockedColumn,
  containsMoneyReference,
  stripSensitiveColumns,
  stripMoneyColumns,
  friendlyError,
} from "./adminAssistant";
import { runReadOnlySql, validateReadOnlySql, type SqlRunResult } from "@/services/sqlTerminal";
import type { SessionUser } from "@/middleware/auth/guards";
import { requireAiCapability } from "./capabilities";
import { assertAiNotBlocked, getDefaultAiModel } from "./access";

export class SqlGenerationError extends Error {}

const MAX_QUESTION_LENGTH = 2000;

const SQL_HELPER_SYSTEM_PROMPT = `
Translate the admin's plain-English question into exactly one read-only SQL
SELECT (or WITH) statement against the tuition centre database described
below. Reply with the SQL statement only — no markdown code fences, no
explanation, no trailing semicolon, nothing before or after it. If the
question genuinely can't be answered with a single SELECT/WITH statement
against this schema, reply with a single SQL comment line explaining why
instead of a query, e.g. "-- there's no column for that".

${SCHEMA_GUIDE}
`.trim();

function extractSql(text: string): string {
  const fenced = text.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  const body = (fenced ? fenced[1] : text).trim();
  return body.replace(/;+\s*$/, "").trim();
}

/**
 * One-shot text-to-SQL for the `@aihelp` prefix in the SQL Terminal's query
 * box — deliberately not the multi-turn askAdminAssistant loop, since the
 * result needs to land in the same results table a manual query produces,
 * not a chat reply. Runs the generated SQL through the exact same
 * validate/guard/strip pipeline runToolQuery uses in adminAssistant.ts.
 */
export async function runAiSqlHelp(
  admin: SessionUser,
  question: string,
): Promise<{ result: SqlRunResult; sql: string }> {
  await requireAiCapability(admin.role, "ADMIN_USE_OPERATIONS_AI");
  await assertAiNotBlocked(admin.id);
  if (question.length > MAX_QUESTION_LENGTH) {
    throw new SqlGenerationError(`Keep the question under ${MAX_QUESTION_LENGTH} characters.`);
  }
  const model = await getDefaultAiModel();

  const client = new Anthropic();
  let response;
  try {
    response = await client.messages.create({
      model,
      max_tokens: 1024,
      system: SQL_HELPER_SYSTEM_PROMPT,
      messages: [{ role: "user", content: question }],
    });
  } catch (error) {
    throw new SqlGenerationError(friendlyError(error));
  }

  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();

  const sql = extractSql(text);
  if (!sql) {
    throw new SqlGenerationError("Couldn't turn that into a query — try rephrasing it.");
  }
  if (sql.startsWith("--")) {
    throw new SqlGenerationError(
      sql.replace(/^--\s*/, "").trim() || "Couldn't turn that into a query — try rephrasing it.",
    );
  }

  const validationError = validateReadOnlySql(sql);
  if (validationError) throw new SqlGenerationError(validationError);
  if (containsBlockedColumn(sql)) {
    throw new SqlGenerationError("That would need a column this assistant isn't allowed to read.");
  }
  if (admin.role === Role.SYSTEM_ADMIN && containsMoneyReference(sql)) {
    throw new SqlGenerationError(
      "Billing, payments and payroll aren't available through this assistant on a System Admin account — check Fees or Payroll instead.",
    );
  }

  const raw = await runReadOnlySql(sql);
  const withoutPii = stripSensitiveColumns(raw);
  const result = admin.role === Role.SYSTEM_ADMIN ? stripMoneyColumns(withoutPii) : withoutPii;

  return { result, sql };
}
