import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { runSqlQuery } = await import("@/services/actions/sqlTerminal");

const db = asMock(prisma);

function form(query: string) {
  const data = new FormData();
  data.append("query", query);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("SYSTEM_ADMIN") } as never);
  db.$executeRawUnsafe.mockResolvedValue(undefined);
});

describe("runSqlQuery", () => {
  it("refuses anyone who is not a system admin, without logging an attempt", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await runSqlQuery(null, form("SELECT 1"));

    expect(result.ok).toBe(false);
    expect(db.sqlTerminalQuery.create).not.toHaveBeenCalled();
  });

  it("logs a validation rejection without ever touching the database", async () => {
    const result = await runSqlQuery(null, form("DELETE FROM student_profile"));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/only select and with/i);
    expect(db.$queryRawUnsafe).not.toHaveBeenCalled();
    expect(db.sqlTerminalQuery.create).toHaveBeenCalledOnce();
    const data = db.sqlTerminalQuery.create.mock.calls[0][0].data;
    expect(data.success).toBe(false);
    expect(data.query).toBe("DELETE FROM student_profile");
    expect(data.userEmail).toBe("test@example.com");
  });

  it("logs a successful query with its row count", async () => {
    db.$queryRawUnsafe.mockResolvedValue([{ id: 1 }, { id: 2 }]);

    const result = await runSqlQuery(null, form("SELECT id FROM student_profile"));

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.rowCount).toBe(2);
    const data = db.sqlTerminalQuery.create.mock.calls[0][0].data;
    expect(data.success).toBe(true);
    expect(data.rowCount).toBe(2);
  });

  it("logs a database-level failure (e.g. unknown column) with its message", async () => {
    db.$queryRawUnsafe.mockRejectedValue(new Error('column "nope" does not exist'));

    const result = await runSqlQuery(null, form("SELECT nope FROM student_profile"));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/does not exist/i);
    const data = db.sqlTerminalQuery.create.mock.calls[0][0].data;
    expect(data.success).toBe(false);
    expect(data.error).toMatch(/does not exist/i);
  });
});
