import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const createMock = vi.fn();

vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    status?: number;
    constructor(message = "API error", status?: number) {
      super(message);
      this.status = status;
    }
  }
  class AuthenticationError extends APIError {}
  class RateLimitError extends APIError {}

  class Anthropic {
    messages = { create: createMock };
    static APIError = APIError;
    static AuthenticationError = AuthenticationError;
    static RateLimitError = RateLimitError;
  }

  return { default: Anthropic };
});

vi.mock("@/services/sqlTerminal", async () => {
  const actual = await vi.importActual<typeof import("@/services/sqlTerminal")>("@/services/sqlTerminal");
  return { ...actual, runReadOnlySql: vi.fn() };
});

const { prisma } = await import("@/models/db/prisma");
const { runReadOnlySql } = await import("@/services/sqlTerminal");
const { runAiSqlHelp, SqlGenerationError } = await import("@/services/ai/sqlHelper");

const db = asMock(prisma);
const runReadOnlySqlMock = vi.mocked(runReadOnlySql);

const BRANCH = {
  branchId: "00000000-0000-7000-8000-0000000000b1",
  centreId: "00000000-0000-7000-8000-0000000000c1",
};
const SYSTEM_ADMIN = { id: "sysadmin-1", name: "Site Admin", email: "sysadmin@example.test", role: "SYSTEM_ADMIN" as const, ...BRANCH };
const ADMIN = { id: "admin-1", name: "Front Desk", email: "admin@example.test", role: "ADMIN" as const, ...BRANCH };

function mockText(text: string) {
  createMock.mockResolvedValue({
    content: [{ type: "text", text }],
    usage: { input_tokens: 100, output_tokens: 20 },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  db.aiRoleGrant.findFirst.mockResolvedValue({ id: "grant-1" });
  db.aiAccessBlock.findUnique.mockResolvedValue(null);
  db.systemSetting.findUnique.mockResolvedValue(null);
});

describe("runAiSqlHelp", () => {
  it("checks the ADMIN_USE_OPERATIONS_AI capability before calling the model", async () => {
    db.aiRoleGrant.findFirst.mockResolvedValue(null);

    await expect(runAiSqlHelp(SYSTEM_ADMIN, "which students owe money")).rejects.toThrow(/ADMIN_USE_OPERATIONS_AI/);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("refuses when a System Admin has blocked this account's AI access", async () => {
    db.aiAccessBlock.findUnique.mockResolvedValue({ userId: SYSTEM_ADMIN.id });

    await expect(runAiSqlHelp(SYSTEM_ADMIN, "which students owe money")).rejects.toThrow(/AI access/i);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("strips a markdown fence and trailing semicolon from the model's reply before running it", async () => {
    mockText("```sql\nSELECT id, name FROM \"user\" WHERE role = 'STUDENT';\n```");
    runReadOnlySqlMock.mockResolvedValue({
      columns: ["id", "name"],
      rows: [{ id: "1", name: "Aiman" }],
      rowCount: 1,
      truncated: false,
    });

    const { sql, result } = await runAiSqlHelp(ADMIN, "list students");

    expect(sql).toBe(`SELECT id, name FROM "user" WHERE role = 'STUDENT'`);
    expect(runReadOnlySqlMock).toHaveBeenCalledWith(sql);
    expect(result.rows).toEqual([{ id: "1", name: "Aiman" }]);
  });

  it("rejects a generated statement that fails the read-only validator", async () => {
    mockText("DELETE FROM \"user\" WHERE id = '1'");

    await expect(runAiSqlHelp(ADMIN, "remove that student")).rejects.toThrow(SqlGenerationError);
    expect(runReadOnlySqlMock).not.toHaveBeenCalled();
  });

  it("rejects a generated statement that names a blocked column", async () => {
    mockText('SELECT ic_number FROM "user"');

    await expect(runAiSqlHelp(ADMIN, "what's their IC number")).rejects.toThrow(/column this assistant isn't allowed/i);
    expect(runReadOnlySqlMock).not.toHaveBeenCalled();
  });

  it("rejects a billing query for a System Admin without hitting the database", async () => {
    mockText("SELECT SUM(total) FROM invoice WHERE status = 'OVERDUE'");

    await expect(runAiSqlHelp(SYSTEM_ADMIN, "how much is outstanding")).rejects.toThrow(/billing/i);
    expect(runReadOnlySqlMock).not.toHaveBeenCalled();
  });

  it("still lets a front-desk Admin run the same billing query", async () => {
    mockText("SELECT SUM(total) FROM invoice WHERE status = 'OVERDUE'");
    runReadOnlySqlMock.mockResolvedValue({ columns: ["sum"], rows: [{ sum: "4250" }], rowCount: 1, truncated: false });

    const { result } = await runAiSqlHelp(ADMIN, "how much is outstanding");

    expect(result.rows).toEqual([{ sum: "4250" }]);
  });

  it("strips a stray money column from a System Admin's SELECT * result instead of leaking it", async () => {
    mockText("SELECT * FROM subject");
    runReadOnlySqlMock.mockResolvedValue({
      columns: ["id", "code", "fee_per_term"],
      rows: [{ id: "1", code: "MATH", fee_per_term: "450.00" }],
      rowCount: 1,
      truncated: false,
    });

    const { result } = await runAiSqlHelp(SYSTEM_ADMIN, "list the subjects");

    expect(result.columns).toEqual(["id", "code"]);
    expect(result.rows).toEqual([{ id: "1", code: "MATH" }]);
  });

  it("surfaces the model's own explanation when it can't produce a query", async () => {
    mockText("-- there's no column that tracks that");

    await expect(runAiSqlHelp(ADMIN, "what's the meaning of life")).rejects.toThrow(/no column that tracks that/);
    expect(runReadOnlySqlMock).not.toHaveBeenCalled();
  });

  it("rejects a question over the length cap before calling the model", async () => {
    await expect(runAiSqlHelp(ADMIN, "x".repeat(2001))).rejects.toThrow(/under 2000 characters/);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("wraps an Anthropic API error into a friendly message", async () => {
    createMock.mockRejectedValue(new Error("authentication method is missing"));

    await expect(runAiSqlHelp(ADMIN, "list students")).rejects.toThrow(/isn't configured/i);
  });
});
