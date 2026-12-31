import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildInvoiceTemplateData } from "@/lib/invoice-template";
import { buildPayslipTemplateData } from "@/lib/payslip-template";

const originalZone = process.env.TZ;
const DAY = new Date("2026-08-01T00:00:00.000Z");

beforeEach(() => {
  process.env.TZ = "America/New_York";
});

afterEach(() => {
  if (originalZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalZone;
});

describe("Word template dates", () => {
  it("prints the stored calendar day on invoices, whatever the server's time zone", () => {
    const data = buildInvoiceTemplateData({
      period: "2026-08",
      issuedOn: DAY,
      dueDate: DAY,
      status: "UNPAID",
      lines: [],
      charges: [],
      payments: [],
      subtotal: 0,
      total: 0,
      lateFeePerDay: 0,
    } as unknown as Parameters<typeof buildInvoiceTemplateData>[0]);

    expect(data.issued_on).toBe("1 August 2026");
    expect(data.due_on).toBe("1 August 2026");
  });

  it("prints the same day on payslips", () => {
    const known: Record<string, unknown> = {
      generatedOn: DAY,
      paidAt: DAY,
      period: "2026-08",
      status: "PAID",
      subjectsTaught: [],
    };
    const input = new Proxy(known, { get: (target, key: string) => target[key] ?? 0 });
    const data = buildPayslipTemplateData(
      input as unknown as Parameters<typeof buildPayslipTemplateData>[0],
    );

    expect(data.issued_on).toBe("1 August 2026");
    expect(data.paid_on).toBe("1 August 2026");
  });
});
