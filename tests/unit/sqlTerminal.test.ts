import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { asMock, createPrismaMock, type PrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { validateReadOnlySql, runReadOnlySql } = await import("@/services/sqlTerminal");

const db = asMock(prisma) as PrismaMock & { $executeRawUnsafe: Mock; $queryRawUnsafe: Mock };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("validateReadOnlySql", () => {
  it("accepts a plain SELECT", () => {
    expect(validateReadOnlySql("SELECT * FROM student_profile")).toBeNull();
  });

  it("accepts a WITH statement", () => {
    expect(validateReadOnlySql("WITH x AS (SELECT 1) SELECT * FROM x")).toBeNull();
  });

  it("accepts a single trailing semicolon", () => {
    expect(validateReadOnlySql("SELECT 1;")).toBeNull();
  });

  it("is case-insensitive on the leading keyword", () => {
    expect(validateReadOnlySql("select 1")).toBeNull();
  });

  it("rejects an empty query", () => {
    expect(validateReadOnlySql("   ")).toMatch(/enter a query/i);
  });

  it("rejects a query that doesn't start with SELECT or WITH", () => {
    expect(validateReadOnlySql("DELETE FROM student_profile")).toMatch(/only select and with/i);
    expect(validateReadOnlySql("DROP TABLE student_profile")).toMatch(/only select and with/i);
    expect(validateReadOnlySql("UPDATE student_profile SET school = 'x'")).toMatch(/only select and with/i);
  });

  it("rejects a second statement smuggled after a semicolon", () => {
    expect(validateReadOnlySql("SELECT 1; DROP TABLE student_profile")).toMatch(/one statement/i);
    expect(validateReadOnlySql("SELECT 1; COMMIT; DELETE FROM student_profile")).toMatch(/one statement/i);
  });

  it("rejects a data-modifying CTE smuggled under WITH", () => {
    expect(
      validateReadOnlySql("WITH deleted AS (DELETE FROM student_profile RETURNING *) SELECT * FROM deleted"),
    ).toMatch(/could write data/i);
  });

  it("rejects write keywords anywhere in the statement", () => {
    expect(validateReadOnlySql("SELECT (INSERT INTO student_profile DEFAULT VALUES)")).toMatch(
      /could write data/i,
    );
  });
});

describe("runReadOnlySql", () => {
  it("sets the transaction read-only and a statement timeout before querying", async () => {
    db.$executeRawUnsafe.mockResolvedValue(undefined);
    db.$queryRawUnsafe.mockResolvedValue([{ id: 1, name: "Ahmad" }]);

    const result = await runReadOnlySql("SELECT id, name FROM student_profile");

    expect(result.columns).toEqual(["id", "name"]);
    expect(result.rows).toEqual([{ id: 1, name: "Ahmad" }]);
    expect(result.rowCount).toBe(1);
    expect(result.truncated).toBe(false);

    const executedSql = db.$executeRawUnsafe.mock.calls.map((call: unknown[]) => call[0]);
    expect(executedSql[0]).toMatch(/read only/i);
    expect(executedSql[1]).toMatch(/statement_timeout/i);
  });

  it("serializes bigint, Date and Buffer values so the result can cross the action boundary", async () => {
    db.$executeRawUnsafe.mockResolvedValue(undefined);
    const when = new Date("2026-01-01T00:00:00.000Z");
    db.$queryRawUnsafe.mockResolvedValue([
      { count: BigInt(10), createdAt: when, blob: Buffer.from("hi") },
    ]);

    const result = await runReadOnlySql("SELECT count, \"createdAt\", blob FROM t");

    expect(result.rows[0]).toEqual({
      count: "10",
      createdAt: when.toISOString(),
      blob: Buffer.from("hi").toString("hex"),
    });
  });

  it("truncates to the row cap and reports it was truncated", async () => {
    db.$executeRawUnsafe.mockResolvedValue(undefined);
    const rows = Array.from({ length: 600 }, (_, i) => ({ id: i }));
    db.$queryRawUnsafe.mockResolvedValue(rows);

    const result = await runReadOnlySql("SELECT id FROM t");

    expect(result.rows).toHaveLength(500);
    expect(result.rowCount).toBe(600);
    expect(result.truncated).toBe(true);
  });

  it("propagates a genuine database error (e.g. read-only violation) to the caller", async () => {
    db.$executeRawUnsafe.mockResolvedValue(undefined);
    db.$queryRawUnsafe.mockRejectedValue(new Error("cannot execute in a read-only transaction"));

    await expect(runReadOnlySql("SELECT nextval('some_seq')")).rejects.toThrow(/read-only transaction/i);
  });
});
