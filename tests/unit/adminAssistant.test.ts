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
const Anthropic = (await import("@anthropic-ai/sdk")).default;
const { runReadOnlySql } = await import("@/services/sqlTerminal");
const {
  askAdminAssistant,
  friendlyError,
  containsBlockedColumn,
  containsMoneyReference,
  stripSensitiveColumns,
  stripMoneyColumns,
} = await import("@/services/ai/adminAssistant");

const db = asMock(prisma);
const runReadOnlySqlMock = vi.mocked(runReadOnlySql);

const BRANCH = {
  branchId: "00000000-0000-7000-8000-0000000000b1",
  centreId: "00000000-0000-7000-8000-0000000000c1",
};
const ADMIN = { id: "admin-1", name: "Front Desk", email: "admin@example.test", role: "ADMIN" as const, ...BRANCH };
const SYSTEM_ADMIN = { id: "sysadmin-1", name: "Site Admin", email: "sysadmin@example.test", role: "SYSTEM_ADMIN" as const, ...BRANCH };

beforeEach(() => {
  vi.clearAllMocks();
  db.sqlTerminalQuery.create.mockResolvedValue({});
  db.aiRoleGrant.findFirst.mockResolvedValue({ id: "grant-1" });
  db.aiConversation.create.mockResolvedValue({ id: "conv-1" });
  db.aiConversation.findUnique.mockResolvedValue({ userId: ADMIN.id });
  db.aiConversation.update.mockResolvedValue({});
  db.aiConversation.deleteMany.mockResolvedValue({ count: 0 });
  db.aiMessage.create.mockResolvedValue({});
  db.aiAccessBlock.findUnique.mockResolvedValue(null);
  db.systemSetting.findUnique.mockResolvedValue(null);
});

describe("containsBlockedColumn", () => {
  it("catches an auth-secret column", () => {
    expect(containsBlockedColumn('SELECT password_hash FROM "user"')).toBe(true);
    expect(containsBlockedColumn('SELECT totp_secret FROM "user"')).toBe(true);
  });

  it("catches a sensitive PII column even behind an alias", () => {
    expect(containsBlockedColumn('SELECT ic_number AS nric FROM "user"')).toBe(true);
    expect(containsBlockedColumn("SELECT medical_notes FROM person_medical_profile")).toBe(true);
  });

  it("catches a driver's license number, same sensitivity class as ic_number", () => {
    expect(containsBlockedColumn("SELECT license_number FROM driver_profile")).toBe(true);
  });

  it("catches the attendance self-check-in code, same sensitivity class as totp_secret", () => {
    expect(containsBlockedColumn("SELECT attendance_code FROM class_session")).toBe(true);
  });

  it("allows an ordinary operational query", () => {
    expect(containsBlockedColumn("SELECT COUNT(*) FROM invoice WHERE status = 'OVERDUE'")).toBe(false);
    expect(containsBlockedColumn("SELECT name, email, phone FROM \"user\" WHERE role = 'ADMIN'")).toBe(false);
  });
});

describe("containsMoneyReference", () => {
  it("catches a query naming a billing/payroll table, even behind an alias", () => {
    expect(containsMoneyReference("SELECT SUM(total) FROM invoice WHERE status = 'OVERDUE'")).toBe(true);
    expect(containsMoneyReference("SELECT * FROM payment_method")).toBe(true);
    expect(containsMoneyReference("SELECT * FROM payslip_line pl")).toBe(true);
    expect(containsMoneyReference("SELECT amount FROM expense_claim_detail")).toBe(true);
    expect(containsMoneyReference("SELECT monthly_salary FROM employment_profile")).toBe(true);
    expect(containsMoneyReference("SELECT max_amount FROM claim_category")).toBe(true);
  });

  it("catches a stray money column on an otherwise non-financial table", () => {
    expect(containsMoneyReference("SELECT fee_per_term FROM subject")).toBe(true);
    expect(containsMoneyReference("SELECT fee_per_term FROM course_offering")).toBe(true);
    expect(containsMoneyReference("SELECT monthly_fee FROM transport_route")).toBe(true);
  });

  it("allows an ordinary non-financial query", () => {
    expect(containsMoneyReference("SELECT name, email FROM \"user\" WHERE role = 'TUTOR'")).toBe(false);
    expect(containsMoneyReference("SELECT COUNT(*) FROM enrolment WHERE status = 'ACTIVE'")).toBe(false);
  });
});

describe("stripSensitiveColumns", () => {
  it("removes a blocked column that arrived via SELECT *, leaving the rest intact", () => {
    const result = stripSensitiveColumns({
      columns: ["id", "name", "ic_number"],
      rows: [{ id: "1", name: "Aiman", ic_number: "990101-01-1234" }],
      rowCount: 1,
      truncated: false,
    });

    expect(result.columns).toEqual(["id", "name"]);
    expect(result.rows).toEqual([{ id: "1", name: "Aiman" }]);
  });

  it("removes license_number and attendance_code the same way, arriving via SELECT *", () => {
    const result = stripSensitiveColumns({
      columns: ["id", "on_duty", "license_number", "status", "attendance_code"],
      rows: [{ id: "1", on_duty: true, license_number: "D1234567", status: "SCHEDULED", attendance_code: "482913" }],
      rowCount: 1,
      truncated: false,
    });

    expect(result.columns).toEqual(["id", "on_duty", "status"]);
    expect(result.rows).toEqual([{ id: "1", on_duty: true, status: "SCHEDULED" }]);
  });

  it("passes results through unchanged when nothing sensitive is present", () => {
    const clean = { columns: ["id", "total"], rows: [{ id: "1", total: 100 }], rowCount: 1, truncated: false };
    expect(stripSensitiveColumns(clean)).toEqual(clean);
  });
});

describe("stripMoneyColumns", () => {
  it("removes a stray money column that arrived via SELECT *, leaving the rest intact", () => {
    const result = stripMoneyColumns({
      columns: ["id", "code", "name", "fee_per_term", "is_active"],
      rows: [{ id: "1", code: "MATH", name: "Mathematics", fee_per_term: "450.00", is_active: true }],
      rowCount: 1,
      truncated: false,
    });

    expect(result.columns).toEqual(["id", "code", "name", "is_active"]);
    expect(result.rows).toEqual([{ id: "1", code: "MATH", name: "Mathematics", is_active: true }]);
  });

  it("passes results through unchanged when no money column is present", () => {
    const clean = { columns: ["id", "name"], rows: [{ id: "1", name: "Aiman" }], rowCount: 1, truncated: false };
    expect(stripMoneyColumns(clean)).toEqual(clean);
  });
});

describe("askAdminAssistant", () => {
  it("checks the ADMIN_USE_OPERATIONS_AI capability before doing anything else", async () => {
    db.aiRoleGrant.findFirst.mockResolvedValue(null);

    await expect(askAdminAssistant(ADMIN, null, [], "How much is outstanding?")).rejects.toThrow(
      /ADMIN_USE_OPERATIONS_AI/,
    );

    expect(createMock).not.toHaveBeenCalled();
    expect(db.aiConversation.create).not.toHaveBeenCalled();
  });

  it("refuses when a System Admin has blocked this account's AI access", async () => {
    db.aiAccessBlock.findUnique.mockResolvedValue({ userId: ADMIN.id });

    await expect(askAdminAssistant(ADMIN, null, [], "How much is outstanding?")).rejects.toThrow(/AI access/i);

    expect(createMock).not.toHaveBeenCalled();
    expect(db.aiConversation.create).not.toHaveBeenCalled();
  });

  it("uses the System Admin's configured default model, not a client-chosen one", async () => {
    db.systemSetting.findUnique.mockResolvedValue({ value: "claude-sonnet-5" });
    createMock.mockResolvedValue({
      stop_reason: "end_turn",
      content: [{ type: "text", text: "Sure." }],
      usage: { input_tokens: 100, output_tokens: 20 },
    });

    const result = await askAdminAssistant(ADMIN, null, [], "How much is outstanding?");

    expect(result.model).toBe("claude-sonnet-5");
    expect(createMock.mock.calls[0][0].model).toBe("claude-sonnet-5");
  });

  it("purges ADMIN_AI conversations idle for more than 24h before doing anything else", async () => {
    createMock.mockResolvedValue({
      stop_reason: "end_turn",
      content: [{ type: "text", text: "Sure." }],
      usage: { input_tokens: 100, output_tokens: 20 },
    });

    await askAdminAssistant(ADMIN, null, [], "How much is outstanding?");

    expect(db.aiConversation.deleteMany).toHaveBeenCalledOnce();
    const where = db.aiConversation.deleteMany.mock.calls[0][0].where;
    expect(where.agentRole).toBe("ADMIN_AI");
    const cutoffs = where.OR.map((clause: { lastMessageAt?: { lt: Date }; startedAt?: { lt: Date } }) =>
      (clause.lastMessageAt ?? clause.startedAt)!.lt,
    );
    for (const cutoff of cutoffs) {
      expect(Date.now() - cutoff.getTime()).toBeGreaterThan(24 * 60 * 60 * 1000 - 5000);
      expect(Date.now() - cutoff.getTime()).toBeLessThan(24 * 60 * 60 * 1000 + 5000);
    }

    expect(db.aiConversation.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(
      db.aiConversation.create.mock.invocationCallOrder[0],
    );
  });

  it("runs a tool call, feeds the result back, and returns the final answer with a computed cost", async () => {
    createMock
      .mockResolvedValueOnce({
        stop_reason: "tool_use",
        content: [
          { type: "tool_use", id: "tool_1", name: "query_database", input: { sql: "SELECT SUM(total) FROM invoice WHERE status = 'OVERDUE'" } },
        ],
        usage: { input_tokens: 1000, output_tokens: 100 },
      })
      .mockResolvedValueOnce({
        stop_reason: "end_turn",
        content: [{ type: "text", text: "4,250 is currently outstanding." }],
        usage: { input_tokens: 1200, output_tokens: 50 },
      });
    runReadOnlySqlMock.mockResolvedValue({
      columns: ["sum"],
      rows: [{ sum: "4250" }],
      rowCount: 1,
      truncated: false,
    });

    const result = await askAdminAssistant(ADMIN, null, [], "How much is outstanding?");

    expect(result.reply).toBe("4,250 is currently outstanding.");
    expect(result.conversationId).toBe("conv-1");
    expect(result.queriesRun).toEqual(["SELECT SUM(total) FROM invoice WHERE status = 'OVERDUE'"]);
    expect(createMock).toHaveBeenCalledTimes(2);

    expect(result.model).toBe("claude-opus-5");
    expect(result.costUsd).toBeCloseTo(2200 / 1_000_000 * 5 + 150 / 1_000_000 * 25, 10);

    expect(db.sqlTerminalQuery.create).toHaveBeenCalledOnce();
    const logged = db.sqlTerminalQuery.create.mock.calls[0][0].data;
    expect(logged.query).toMatch(/via AI Assistant/);
    expect(logged.success).toBe(true);
    expect(logged.userEmail).toBe(ADMIN.email);

    expect(db.aiMessage.create).toHaveBeenCalledTimes(2);
    const [userCall, assistantCall] = db.aiMessage.create.mock.calls.map((c) => c[0].data);
    expect(userCall).toMatchObject({ conversationId: "conv-1", sender: "user", content: "How much is outstanding?" });
    expect(assistantCall).toMatchObject({ conversationId: "conv-1", sender: "assistant", content: "4,250 is currently outstanding." });
  });

  it("starts a fresh conversation instead of writing into another admin's when the id doesn't belong to the caller", async () => {
    createMock.mockResolvedValue({
      stop_reason: "end_turn",
      content: [{ type: "text", text: "Sure." }],
      usage: { input_tokens: 500, output_tokens: 20 },
    });
    db.aiConversation.findUnique.mockResolvedValue({ userId: "00000000-0000-7000-8000-000000000099" });
    db.aiConversation.create.mockResolvedValue({ id: "fresh-conv" });

    const result = await askAdminAssistant(ADMIN, "someone-elses-conv", [], "How much is outstanding?");

    expect(result.conversationId).toBe("fresh-conv");
    expect(db.aiConversation.create).toHaveBeenCalledOnce();
  });

  it("refuses a tool call that names a blocked column without hitting the database", async () => {
    createMock
      .mockResolvedValueOnce({
        stop_reason: "tool_use",
        content: [
          { type: "tool_use", id: "tool_1", name: "query_database", input: { sql: 'SELECT ic_number FROM "user"' } },
        ],
        usage: { input_tokens: 900, output_tokens: 40 },
      })
      .mockResolvedValueOnce({
        stop_reason: "end_turn",
        content: [{ type: "text", text: "I can't look up NRIC numbers here." }],
        usage: { input_tokens: 950, output_tokens: 30 },
      });

    const result = await askAdminAssistant(ADMIN, null, [], "What's this student's IC number?");

    expect(result.reply).toBe("I can't look up NRIC numbers here.");
    expect(runReadOnlySqlMock).not.toHaveBeenCalled();

    const secondCallArgs = createMock.mock.calls[1][0];
    const toolResultMessage = secondCallArgs.messages.at(-1);
    expect(toolResultMessage.content[0].is_error).toBe(true);
  });

  it("refuses a billing query for a System Admin without hitting the database", async () => {
    createMock
      .mockResolvedValueOnce({
        stop_reason: "tool_use",
        content: [
          { type: "tool_use", id: "tool_1", name: "query_database", input: { sql: "SELECT SUM(total) FROM invoice WHERE status = 'OVERDUE'" } },
        ],
        usage: { input_tokens: 900, output_tokens: 40 },
      })
      .mockResolvedValueOnce({
        stop_reason: "end_turn",
        content: [{ type: "text", text: "I can't help with billing on a System Admin account." }],
        usage: { input_tokens: 950, output_tokens: 30 },
      });

    const result = await askAdminAssistant(SYSTEM_ADMIN, null, [], "How much is outstanding?");

    expect(result.reply).toBe("I can't help with billing on a System Admin account.");
    expect(runReadOnlySqlMock).not.toHaveBeenCalled();

    const secondCallArgs = createMock.mock.calls[1][0];
    const toolResultMessage = secondCallArgs.messages.at(-1);
    expect(toolResultMessage.content[0].is_error).toBe(true);

    expect(db.aiRoleGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ role: "SYSTEM_ADMIN" }) }),
    );
  });

  it("still lets a front-desk Admin run the same billing query", async () => {
    createMock
      .mockResolvedValueOnce({
        stop_reason: "tool_use",
        content: [
          { type: "tool_use", id: "tool_1", name: "query_database", input: { sql: "SELECT SUM(total) FROM invoice WHERE status = 'OVERDUE'" } },
        ],
        usage: { input_tokens: 1000, output_tokens: 100 },
      })
      .mockResolvedValueOnce({
        stop_reason: "end_turn",
        content: [{ type: "text", text: "4,250 is currently outstanding." }],
        usage: { input_tokens: 1200, output_tokens: 50 },
      });
    runReadOnlySqlMock.mockResolvedValue({
      columns: ["sum"],
      rows: [{ sum: "4250" }],
      rowCount: 1,
      truncated: false,
    });

    const result = await askAdminAssistant(ADMIN, null, [], "How much is outstanding?");

    expect(result.reply).toBe("4,250 is currently outstanding.");
    expect(runReadOnlySqlMock).toHaveBeenCalledOnce();
  });

  it("strips a stray money column from a System Admin's SELECT * result instead of leaking it", async () => {
    createMock
      .mockResolvedValueOnce({
        stop_reason: "tool_use",
        content: [
          { type: "tool_use", id: "tool_1", name: "query_database", input: { sql: "SELECT * FROM subject" } },
        ],
        usage: { input_tokens: 900, output_tokens: 40 },
      })
      .mockResolvedValueOnce({
        stop_reason: "end_turn",
        content: [{ type: "text", text: "Here are the subjects." }],
        usage: { input_tokens: 950, output_tokens: 30 },
      });
    runReadOnlySqlMock.mockResolvedValue({
      columns: ["id", "code", "fee_per_term"],
      rows: [{ id: "1", code: "MATH", fee_per_term: "450.00" }],
      rowCount: 1,
      truncated: false,
    });

    await askAdminAssistant(SYSTEM_ADMIN, null, [], "List the subjects.");

    expect(runReadOnlySqlMock).toHaveBeenCalledOnce();
    const secondCallArgs = createMock.mock.calls[1][0];
    const toolResult = JSON.parse(secondCallArgs.messages.at(-1).content[0].content);
    expect(toolResult.columns).toEqual(["id", "code"]);
    expect(toolResult.rows).toEqual([{ id: "1", code: "MATH" }]);
  });

  it("stops after the iteration cap instead of looping forever", async () => {
    createMock.mockResolvedValue({
      stop_reason: "tool_use",
      content: [
        { type: "tool_use", id: "tool_x", name: "query_database", input: { sql: "SELECT 1" } },
      ],
      usage: { input_tokens: 800, output_tokens: 60 },
    });
    runReadOnlySqlMock.mockResolvedValue({ columns: ["?column?"], rows: [{ "?column?": 1 }], rowCount: 1, truncated: false });

    const result = await askAdminAssistant(ADMIN, null, [], "Keep querying forever");

    expect(result.reply).toMatch(/more steps than i'm allowed/i);
    expect(createMock).toHaveBeenCalledTimes(6);
  });
});

function mockErrorInstance(ctor: abstract new (...args: never[]) => Error): Error {
  return Object.create(ctor.prototype) as Error;
}

describe("friendlyError", () => {
  it("gives a specific message for a missing/invalid API key", () => {
    expect(friendlyError(mockErrorInstance(Anthropic.AuthenticationError))).toMatch(/isn't configured/i);
  });

  it("gives a specific message for rate limiting", () => {
    expect(friendlyError(mockErrorInstance(Anthropic.RateLimitError))).toMatch(/a lot of requests/i);
  });

  it("falls back to a generic message for anything else", () => {
    expect(friendlyError(new Error("boom"))).toMatch(/couldn't answer/i);
  });
});
