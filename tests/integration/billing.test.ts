import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const {
  updateInvoice,
  updateInvoiceFull,
  refreshOverdueInvoices,
  recordFamilyPayment,
  generateInvoicesForStudents,
  removeInvoiceLineItem,
} = await import("@/services/actions/billing");

function taxRate(rate: number) {
  db.systemSetting.findUnique.mockResolvedValue({ value: String(rate) });
}

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
  taxRate(0);
});

describe("updateInvoice — discounts", () => {
  const DISCOUNTED = {
    id: "inv-1",
    subtotal: 330,
    discountAmount: 30,
    taxAmount: 0,
    paidAt: null,
    note: null,
  };

  it("never lets a discount drive the total below zero", async () => {
    taxRate(0);
    db.invoice.findUnique.mockResolvedValue(DISCOUNTED);
    db.invoice.update.mockResolvedValue({});

    const result = await updateInvoice(
      null,
      form({ id: "inv-1", status: "UNPAID", amount: "10", discountAmount: "30" }),
    );

    expect(result.ok).toBe(true);
    const data = db.invoice.update.mock.calls[0][0].data;
    expect(data.discountAmount).toBe(10);
    expect(data.total).toBe(0);
  });

  it("allows an amount exactly equal to the discount", async () => {
    taxRate(0);
    db.invoice.findUnique.mockResolvedValue(DISCOUNTED);
    db.invoice.update.mockResolvedValue({});

    const result = await updateInvoice(
      null,
      form({ id: "inv-1", status: "UNPAID", amount: "30", discountAmount: "30" }),
    );

    expect(result.ok).toBe(true);
    expect(db.invoice.update.mock.calls[0][0].data.total).toBe(0);
  });

  it("keeps the discount when the amount is raised", async () => {
    taxRate(0);
    db.invoice.findUnique.mockResolvedValue(DISCOUNTED);
    db.invoice.update.mockResolvedValue({});

    await updateInvoice(
      null,
      form({ id: "inv-1", status: "UNPAID", amount: "500", discountAmount: "30" }),
    );

    expect(db.invoice.update.mock.calls[0][0].data.total).toBe(470);
  });

  it("recomputes the tax line instead of leaving it stale", async () => {
    taxRate(6);
    db.invoice.findUnique.mockResolvedValue({
      ...DISCOUNTED,
      taxAmount: 52.2,
    });
    db.invoice.update.mockResolvedValue({});

    await updateInvoice(
      null,
      form({ id: "inv-1", status: "UNPAID", amount: "400", discountAmount: "30" }),
    );

    const data = db.invoice.update.mock.calls[0][0].data;
    expect(data.taxAmount).toBe(22.2);
    expect(data.total).toBe(392.2);
  });
});

describe("updateInvoice totals", () => {
  const existing = {
    id: "inv-1",
    subtotal: 660,
    discountAmount: 30,
    taxAmount: 0,
    paidAt: null,
    note: null,
  };

  it("recomputes total as subtotal minus discount plus tax", async () => {
    db.invoice.findUnique.mockResolvedValue(existing);
    db.invoice.update.mockResolvedValue({});

    await updateInvoice(
      null,
      form({ id: "inv-1", status: "UNPAID", amount: "700" }),
    );

    const data = db.invoice.update.mock.calls[0][0].data;
    expect(data.subtotal).toBe(700);
    expect(data.total).toBe(670);
  });

  it("keeps the existing subtotal when no amount is supplied", async () => {
    db.invoice.findUnique.mockResolvedValue(existing);
    db.invoice.update.mockResolvedValue({});

    await updateInvoice(null, form({ id: "inv-1", status: "PAID" }));

    const data = db.invoice.update.mock.calls[0][0].data;
    expect(data.subtotal).toBe(660);
    expect(data.total).toBe(630);
  });

  it("stamps paidAt when marking paid, and clears it otherwise", async () => {
    db.invoice.findUnique.mockResolvedValue(existing);
    db.invoice.update.mockResolvedValue({});

    await updateInvoice(null, form({ id: "inv-1", status: "PAID" }));
    expect(db.invoice.update.mock.calls[0][0].data.paidAt).toBeInstanceOf(Date);

    vi.clearAllMocks();
    db.invoice.findUnique.mockResolvedValue({ ...existing, paidAt: new Date() });
    db.invoice.update.mockResolvedValue({});

    await updateInvoice(null, form({ id: "inv-1", status: "UNPAID" }));
    expect(db.invoice.update.mock.calls[0][0].data.paidAt).toBeNull();
  });

  it("does not re-stamp paidAt on an already-paid invoice", async () => {
    const paidAt = new Date("2026-07-01T00:00:00Z");
    db.invoice.findUnique.mockResolvedValue({ ...existing, paidAt });
    db.invoice.update.mockResolvedValue({});

    await updateInvoice(null, form({ id: "inv-1", status: "PAID" }));

    expect(db.invoice.update.mock.calls[0][0].data.paidAt).toBe(paidAt);
  });

  it("is admin-only", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("PARENT") } as never);

    const result = await updateInvoice(null, form({ id: "inv-1", status: "PAID" }));

    expect(result.ok).toBe(false);
    expect(db.invoice.update).not.toHaveBeenCalled();
  });
});

describe("refreshOverdueInvoices", () => {
  it("only sweeps unpaid invoices past their due date", async () => {
    db.invoice.updateMany.mockResolvedValue({ count: 3 });

    const result = await refreshOverdueInvoices();

    expect(result.ok).toBe(true);
    const args = db.invoice.updateMany.mock.calls[0][0];
    expect(args.where.status).toBe("UNPAID");
    expect(args.where.dueDate.lt).toBeInstanceOf(Date);
    expect(args.data.status).toBe("OVERDUE");
  });

  it("says so when nothing needed changing", async () => {
    db.invoice.updateMany.mockResolvedValue({ count: 0 });

    const result = await refreshOverdueInvoices();

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.message).toContain("No invoices");
  });
});

describe("recordFamilyPayment — double-submit safety", () => {
  const INVOICES = [
    { id: "inv-1", invoiceNumber: "INV-1", status: "UNPAID", total: 100, paidAt: null },
    { id: "inv-2", invoiceNumber: "INV-2", status: "UNPAID", total: 200, paidAt: null },
  ];

  function formWithInvoices(ids: string[]) {
    const data = new FormData();
    for (const id of ids) data.append("invoiceIds", id);
    data.append("paymentMethodId", "method-1");
    return data;
  }

  it("creates exactly one Payment per invoice on a normal, uncontested submit", async () => {
    db.invoice.findMany.mockResolvedValue(INVOICES);
    db.invoice.updateMany.mockResolvedValue({ count: 1 });
    db.payment.create.mockResolvedValue({});

    const result = await recordFamilyPayment(null, formWithInvoices(["inv-1", "inv-2"]));

    expect(result.ok).toBe(true);
    expect(db.payment.create).toHaveBeenCalledTimes(2);
    if (result.ok) expect(result.message).toContain("2 invoices");
  });

  it("skips creating a Payment for an invoice a concurrent request already settled", async () => {
    db.invoice.findMany.mockResolvedValue(INVOICES);
    db.invoice.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    db.payment.create.mockResolvedValue({});

    const result = await recordFamilyPayment(null, formWithInvoices(["inv-1", "inv-2"]));

    expect(result.ok).toBe(true);
    expect(db.payment.create).toHaveBeenCalledTimes(1);
    expect(db.payment.create.mock.calls[0][0].data.invoiceId).toBe("inv-2");
    if (result.ok) expect(result.message).toContain("1 invoice");
  });

  it("fails cleanly, with no Payment rows at all, when every invoice lost the race", async () => {
    db.invoice.findMany.mockResolvedValue(INVOICES);
    db.invoice.updateMany.mockResolvedValue({ count: 0 });

    const result = await recordFamilyPayment(null, formWithInvoices(["inv-1", "inv-2"]));

    expect(result.ok).toBe(false);
    expect(db.payment.create).not.toHaveBeenCalled();
    if (!result.ok) expect(result.error).toContain("already settled");
  });
});

describe("generateInvoicesForStudents — line overrides", () => {
  const STUDENT = {
    id: "student-1",
    user: { name: "Ali Bin Ahmad" },
    gradeLevel: { code: "F1", label: "Form 1" },
    invoices: [],
    enrolments: [
      { courseOffering: { id: "co-1", feePerTerm: "150.00", subject: { name: "Mathematics" } } },
      { courseOffering: { id: "co-2", feePerTerm: "100.00", subject: { name: "Science" } } },
    ],
    reservations: [],
  };

  function studentsForm(overridesPayload?: unknown) {
    const data = new FormData();
    data.append("studentIds", "student-1");
    data.set("scope", "once");
    data.set("dueDate", "2026-09-10");
    data.set("note", "");
    data.set("charges", "[]");
    if (overridesPayload !== undefined) {
      data.set("lineOverrides", JSON.stringify(overridesPayload));
    }
    return data;
  }

  beforeEach(() => {
    taxRate(0);
    db.parentStudentLink.findMany.mockResolvedValue([]);
    db.studentProfile.findMany.mockResolvedValue([STUDENT]);
    db.systemSetting.findMany.mockResolvedValue([]);
    db.invoiceSchedule.findMany.mockResolvedValue([]);
    db.invoice.findMany.mockResolvedValue([]);
    db.invoice.count.mockResolvedValue(0);
    db.invoice.create.mockResolvedValue({});
    db.period.findUnique.mockResolvedValue({ id: "period-2026-09" });
  });

  it("raises the invoice from the computed lines when nothing is overridden", async () => {
    const result = await generateInvoicesForStudents(null, studentsForm());

    expect(result.ok).toBe(true);
    const data = db.invoice.create.mock.calls[0][0].data;
    expect(data.subtotal).toBe(250);
    expect(data.total).toBe(250);
    expect(data.lines.create).toHaveLength(2);
  });

  it("bills a renamed/repriced line instead of the computed one, before the invoice ever exists", async () => {
    const overrides = {
      "student-1": { edits: { 0: { description: "Mathematics (adjusted)", amount: 120 } } },
    };
    const result = await generateInvoicesForStudents(null, studentsForm(overrides));

    expect(result.ok).toBe(true);
    const data = db.invoice.create.mock.calls[0][0].data;
    const lines = data.lines.create;
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({
      description: "Mathematics (adjusted)",
      lineTotal: 120,
      unitAmount: 120,
    });
    expect(data.subtotal).toBe(220);
    expect(data.total).toBe(220);
  });

  it("drops a removed line from what actually gets billed", async () => {
    const overrides = { "student-1": { removed: [1] } };
    const result = await generateInvoicesForStudents(null, studentsForm(overrides));

    expect(result.ok).toBe(true);
    const data = db.invoice.create.mock.calls[0][0].data;
    expect(data.lines.create).toHaveLength(1);
    expect(data.lines.create[0].description).toBe("Mathematics");
    expect(data.subtotal).toBe(150);
  });

  it("skips the student instead of raising an empty invoice when every line is removed", async () => {
    const overrides = { "student-1": { removed: [0, 1] } };
    const result = await generateInvoicesForStudents(null, studentsForm(overrides));

    expect(result.ok).toBe(false);
    expect(db.invoice.create).not.toHaveBeenCalled();
  });
});

describe("updateInvoiceFull — discounts survive an edit", () => {
  async function editing(invoice: Record<string, unknown>) {
    db.invoice.findUnique.mockResolvedValue({
      id: "inv-1",
      studentId: "s1",
      status: "UNPAID",
      invoiceNumber: "INV-202608-0001",
      paidAt: null,
      note: null,
      ...invoice,
    });
    db.invoice.update.mockResolvedValue({});
    try {
      await updateInvoiceFull(
        null,
        form({ id: "inv-1", status: "UNPAID", dueDate: "2026-08-21", charges: "[]" }),
      );
    } catch (error) {
      if (!(error as Error).message.startsWith("NEXT_REDIRECT")) throw error;
    }
    return db.invoice.update.mock.calls[0][0].data;
  }

  it("keeps a discounted total when nothing else changes", async () => {
    const data = await editing({ subtotal: 200, discountAmount: 50, taxRate: 0 });

    expect(data.total).toBe(150);
  });

  it("taxes the discounted amount, not the full subtotal", async () => {
    const data = await editing({ subtotal: 200, discountAmount: 50, taxRate: 10 });

    expect(data.taxAmount).toBe(15);
    expect(data.total).toBe(165);
  });

  it("is unchanged for an invoice with no discount", async () => {
    const data = await editing({ subtotal: 200, discountAmount: 0, taxRate: 10 });

    expect(data.taxAmount).toBe(20);
    expect(data.total).toBe(220);
  });
});

describe("line item edits keep the discount", () => {
  it("re-totals a discounted invoice against the discounted amount", async () => {
    db.invoice.findUnique.mockResolvedValue({
      id: "inv-1",
      subtotal: 200,
      discountAmount: 50,
      taxRate: 10,
      chargesSnapshot: null,
      lines: [
        { id: "line-1", invoiceId: "inv-1", quantity: 1, lineTotal: 120 },
        { id: "line-2", invoiceId: "inv-1", quantity: 1, lineTotal: 80 },
      ],
    });
    db.invoiceLine.delete.mockResolvedValue({});
    db.invoice.update.mockResolvedValue({});

    const result = await removeInvoiceLineItem(
      null,
      form({ invoiceId: "inv-1", lineId: "line-2" }),
    );

    expect(result.ok).toBe(true);
    const data = db.invoice.update.mock.calls[0][0].data;
    expect(data.subtotal).toBe(120);
    expect(data.taxAmount).toBe(7);
    expect(data.total).toBe(77);
  });
});
