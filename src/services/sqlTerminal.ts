import { prisma } from "@/models/db/prisma";

const MAX_ROWS = 500;
const STATEMENT_TIMEOUT_MS = 5000;

const WRITE_KEYWORDS = [
  "INSERT",
  "UPDATE",
  "DELETE",
  "DROP",
  "ALTER",
  "TRUNCATE",
  "CREATE",
  "GRANT",
  "REVOKE",
  "COMMIT",
  "ROLLBACK",
  "BEGIN",
  "SET",
  "COPY",
  "CALL",
  "DO",
  "VACUUM",
  "REINDEX",
  "CLUSTER",
  "LOCK",
  "LISTEN",
  "NOTIFY",
  "PREPARE",
  "EXECUTE",
  "DEALLOCATE",
  "MERGE",
  "REFRESH",
];
const WRITE_KEYWORD_PATTERN = new RegExp(`\\b(${WRITE_KEYWORDS.join("|")})\\b`, "i");

const SECRET_COLUMN_PATTERN = /password_hash|totp_secret|code_hash/i;
const ESCAPED_IDENTIFIER_PATTERN = /\bu&["']/i;
const SECRET_VALUE_PATTERN =
  /\$2[abxy]?\$\d{2}\$[./A-Za-z0-9]{53}|[A-Za-z0-9+/]{16}:[A-Za-z0-9+/]{22}==:[A-Za-z0-9+/]+={0,2}/g;
const REDACTED = "[redacted]";

export function validateReadOnlySql(sql: string): string | null {
  const trimmed = sql.trim();
  if (!trimmed) return "Enter a query first.";

  const withoutTrailing = trimmed.endsWith(";") ? trimmed.slice(0, -1) : trimmed;
  if (withoutTrailing.includes(";")) {
    return "Only one statement at a time — remove the extra \";\".";
  }

  if (!/^(select|with)\b/i.test(withoutTrailing)) {
    return "Only SELECT and WITH (read-only) statements are allowed.";
  }

  if (WRITE_KEYWORD_PATTERN.test(withoutTrailing)) {
    return "That looks like it could write data — only reads are allowed here.";
  }

  if (SECRET_COLUMN_PATTERN.test(withoutTrailing) || ESCAPED_IDENTIFIER_PATTERN.test(withoutTrailing)) {
    return "Password and authenticator secrets can't be read here.";
  }

  return null;
}

class RollbackAfterRead extends Error {
  constructor(public readonly payload: Record<string, unknown>[]) {
    super("rollback-after-read");
  }
}

export interface SqlRunResult {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
}

export async function runReadOnlySql(sql: string): Promise<SqlRunResult> {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
      await tx.$executeRawUnsafe(`SET LOCAL statement_timeout = ${STATEMENT_TIMEOUT_MS}`);
      const rows = (await tx.$queryRawUnsafe(sql)) as Record<string, unknown>[];
      throw new RollbackAfterRead(rows);
    });
  } catch (error) {
    if (error instanceof RollbackAfterRead) {
      const rows = error.payload;
      const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
      return {
        columns,
        rows: rows.slice(0, MAX_ROWS).map(serializeRow),
        rowCount: rows.length,
        truncated: rows.length > MAX_ROWS,
      };
    }
    if (error instanceof Error && redactSecretValues(error.message) !== error.message) {
      throw new Error(redactSecretValues(error.message));
    }
    throw error;
  }
  throw new Error("Query did not run.");
}

function serializeRow(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, redactSecretKeys(key, serializeValue(value))]),
  );
}

function redactSecretKeys(key: string, value: unknown): unknown {
  return SECRET_COLUMN_PATTERN.test(key) ? REDACTED : value;
}

function redactSecretValues(text: string): string {
  return text.replace(SECRET_VALUE_PATTERN, REDACTED);
}

function serializeValue(value: unknown): string | number | boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) {
    const text = value.toString("latin1");
    return redactSecretValues(text) === text ? value.toString("hex") : REDACTED;
  }
  if (typeof value === "object") return redactSecretValues(JSON.stringify(value, redactSecretKeys));
  if (typeof value === "string") return redactSecretValues(value);
  return value as number | boolean;
}
