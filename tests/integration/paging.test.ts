import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { listUsersPaged, listInvoicesPaged } = await import(
  "@/services/queries/admin"
);
const { parseTableParams } = await import("@/services/queries/table");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listUsersPaged", () => {
  it("searches name, email and phone together", async () => {
    db.user.count.mockResolvedValue(3);
    db.user.findMany.mockResolvedValue([]);

    await listUsersPaged(parseTableParams({ q: "aisyah" }));

    const where = db.user.count.mock.calls[0][0].where;
    const clauses = where.OR as Record<string, { mode?: string }>[];
    expect(clauses).toHaveLength(3);
    expect(clauses[0].name).toEqual({ contains: "aisyah", mode: "insensitive" });
    expect(
      clauses.every((clause) => Object.values(clause)[0].mode === "insensitive"),
    ).toBe(true);
  });

  it("omits the OR clause entirely when there is no search term", async () => {
    db.user.count.mockResolvedValue(0);
    db.user.findMany.mockResolvedValue([]);

    await listUsersPaged(parseTableParams({}));

    expect(db.user.count.mock.calls[0][0].where.OR).toBeUndefined();
  });

  it("applies role and status filters", async () => {
    db.user.count.mockResolvedValue(0);
    db.user.findMany.mockResolvedValue([]);

    await listUsersPaged(
      parseTableParams(
        { role: "TUTOR", status: "PENDING" },
        { filterKeys: ["role", "status"] },
      ),
    );

    const where = db.user.count.mock.calls[0][0].where;
    expect(where.role).toBe("TUTOR");
    expect(where.status).toBe("PENDING");
    expect(where.deletedAt).toBeNull();
  });

  it("clamps a page past the end back onto the last page of results", async () => {
    db.user.count.mockResolvedValue(123);
    db.user.findMany.mockResolvedValue([]);

    await listUsersPaged(parseTableParams({ page: "99", pageSize: "25" }));

    expect(db.user.findMany.mock.calls[0][0].skip).toBe(100);
    expect(db.user.findMany.mock.calls[0][0].take).toBe(25);
  });

  it("never asks Postgres for a negative offset", async () => {
    db.user.count.mockResolvedValue(0);
    db.user.findMany.mockResolvedValue([]);

    await listUsersPaged(parseTableParams({ page: "-5" }));

    expect(db.user.findMany.mock.calls[0][0].skip).toBe(0);
  });

  it("sorts by the requested column and direction", async () => {
    db.user.count.mockResolvedValue(0);
    db.user.findMany.mockResolvedValue([]);

    await listUsersPaged(parseTableParams({ sort: "name", dir: "desc" }));

    expect(db.user.findMany.mock.calls[0][0].orderBy).toEqual([{ name: "desc" }]);
  });
});

describe("listInvoicesPaged", () => {
  beforeEach(() => {
    db.invoice.count.mockResolvedValue(60);
    db.invoice.findMany.mockResolvedValue([]);
    db.invoice.groupBy.mockResolvedValue([]);
  });

  it("searches invoice number and student name", async () => {
    await listInvoicesPaged(parseTableParams({ q: "INV-2026" }));

    const where = db.invoice.count.mock.calls[0][0].where;
    expect(where.OR[0].invoiceNumber).toEqual({
      contains: "INV-2026",
      mode: "insensitive",
    });
    expect(where.OR[1].student.user.name).toBeDefined();
  });

  it("computes headline totals unfiltered so a filter cannot zero them out", async () => {
    await listInvoicesPaged(
      parseTableParams({ status: "OVERDUE" }, { filterKeys: ["status"] }),
    );

    expect(db.invoice.groupBy).toHaveBeenCalledTimes(2);
    const filtered = db.invoice.groupBy.mock.calls[0][0].where;
    const overall = db.invoice.groupBy.mock.calls[1][0].where;

    expect(filtered.status).toBe("OVERDUE");
    expect(overall.status).toBeUndefined();
    expect(overall.deletedAt).toBeNull();
  });
});
