import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";
import type { Prisma } from "@prisma/client";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { billAllUnbilledStudents } = await import("@/services/billing/create");

const db = asMock(prisma);

function enrolled(
  rows: { id: string; name: string; fees: number[]; billed?: string[] }[],
) {
  db.studentProfile.findMany.mockResolvedValue(
    rows.map((row) => ({
      id: row.id,
      user: { name: row.name },
      gradeLevel: { code: "FORM_5" },
      invoices: (row.billed ?? []).map((period) => ({ period })),
      enrolments: row.fees.map((fee, index) => ({
        courseOffering: {
          id: `off-${row.id}-${index}`,
          feePerTerm: fee,
          subject: { name: `Subject ${index + 1}` },
        },
      })),
      reservations: [],
    })),
  );
}

function invoices(options: {
  billedStudentIds?: string[];
  issuedNumbers?: string[];
}) {
  db.invoice.findMany.mockImplementation(
    ({ select }: Prisma.InvoiceFindManyArgs) =>
      Promise.resolve(
        select?.invoiceNumber
          ? (options.issuedNumbers ?? []).map((invoiceNumber) => ({ invoiceNumber }))
          : (options.billedStudentIds ?? []).map((studentId) => ({ studentId })),
      ),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  db.parentStudentLink.findMany.mockResolvedValue([]);
  db.invoiceSchedule.findMany.mockResolvedValue([]);
  db.period.findUnique.mockResolvedValue({ id: "period-2026-08" });
});

describe("billAllUnbilledStudents", () => {
  it("bills every student who has something to bill and nothing invoiced yet", async () => {
    enrolled([
      { id: "s1", name: "Ahmad", fees: [230] },
      { id: "s2", name: "Nobody enrolled", fees: [] },
    ]);
    invoices({});
    db.invoice.create.mockResolvedValue({ id: "inv" });

    const result = await billAllUnbilledStudents("2026-08", {
      dueDate: new Date("2026-08-21T00:00:00.000Z"),
      taxRate: 0,
    });

    expect(result.billedCount).toBe(1);
    expect(result.billedNames).toEqual(["Ahmad"]);
    expect(db.invoice.create).toHaveBeenCalledOnce();
    expect(db.invoice.create.mock.calls[0][0].data.autoBilled).toBe(true);
  });

  it("does not bill a student twice for the same period", async () => {
    enrolled([{ id: "s1", name: "Ahmad", fees: [230] }]);
    invoices({ billedStudentIds: ["s1"] });

    const result = await billAllUnbilledStudents("2026-08", {
      dueDate: new Date("2026-08-21T00:00:00.000Z"),
      taxRate: 0,
    });

    expect(result.billedCount).toBe(0);
    expect(db.invoice.create).not.toHaveBeenCalled();
  });

  it("continues numbering past the highest issued number, not the row count", async () => {
    enrolled([{ id: "s1", name: "Ahmad", fees: [230] }]);
    invoices({ issuedNumbers: ["INV-202608-0007"] });
    db.invoice.create.mockResolvedValue({ id: "inv" });

    await billAllUnbilledStudents("2026-08", {
      dueDate: new Date("2026-08-21T00:00:00.000Z"),
      taxRate: 0,
    });

    expect(db.invoice.create.mock.calls[0][0].data.invoiceNumber).toBe(
      "INV-202608-0008",
    );
  });

  it("gives every student in one run a distinct number", async () => {
    enrolled([
      { id: "s1", name: "Ahmad", fees: [230] },
      { id: "s2", name: "Siti", fees: [180] },
    ]);
    invoices({});
    db.invoice.create.mockResolvedValue({ id: "inv" });

    await billAllUnbilledStudents("2026-08", {
      dueDate: new Date("2026-08-21T00:00:00.000Z"),
      taxRate: 0,
    });

    const numbers = db.invoice.create.mock.calls.map(
      (call) => call[0].data.invoiceNumber,
    );
    expect(numbers).toEqual(["INV-202608-0001", "INV-202608-0002"]);
  });
});
