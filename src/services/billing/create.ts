import { Prisma } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { computeTotals } from "@/services/billing/money";
import { chargesForStudents, getStudentCharges } from "@/services/billing/charges";
import { invoiceNumberIssuer, withInvoiceNumber } from "@/services/billing/invoice-number";
import { getGlobalInvoiceCharges, getServiceTaxRate } from "@/services/queries/settings";
import { resolveCharges, sumCharges, serviceTaxCharge, type ResolvedCharge } from "@/lib/invoice-charges";
import { findOrCreateMonthPeriod } from "@/services/periods";

export async function billAllUnbilledStudents(
  period: string,
  options: {
    dueDate: Date;
    taxRate: number;
    note?: string | null;
    createdById?: string | null;
  },
): Promise<{ billedCount: number; billedNames: string[] }> {
  const [periodId, charges, already, scheduled, issue] = await Promise.all([
    findOrCreateMonthPeriod(period),
    getStudentCharges(),
    prisma.invoice.findMany({
      where: { period: { code: period } },
      select: { studentId: true },
    }),
    prisma.invoiceSchedule.findMany({
      where: { active: true },
      select: { studentId: true },
    }),
    invoiceNumberIssuer(period),
  ]);

  const skip = new Set([...already.map((row) => row.studentId), ...scheduled.map((row) => row.studentId)]);
  const billable = charges.filter(
    (row) => !skip.has(row.studentId) && row.subtotal > 0,
  );

  const billed: typeof billable = [];
  for (const row of billable) {
    const totals = computeTotals(row.subtotal, undefined, options.taxRate);

    await withInvoiceNumber(issue, (invoiceNumber) =>
      prisma.invoice.create({
        data: {
          invoiceNumber,
          studentId: row.studentId,
          periodId,
          subtotal: totals.subtotal,
          discountAmount: totals.discount,
          taxRate: totals.taxRate,
          taxAmount: totals.taxAmount,
          total: totals.total,
          currency: "MYR",
          dueDate: options.dueDate,
          note: options.note || null,
          createdById: options.createdById ?? null,
          autoBilled: true,
          lines: { create: row.lines },
        },
      }),
    );
    billed.push(row);
  }

  return {
    billedCount: billed.length,
    billedNames: billed.map((row) => row.name),
  };
}

export async function billScheduledStudents(
  period: string,
  options: { dueDate: Date; note?: string | null },
): Promise<{ billedCount: number; billedNames: string[] }> {
  const [periodId, schedules, global, already, taxRate, issue] = await Promise.all([
    findOrCreateMonthPeriod(period),
    prisma.invoiceSchedule.findMany({
      where: { active: true, monthsRemaining: { gt: 0 } },
      include: {
        student: { select: { user: { select: { name: true } } } },
        invoiceScheduleLines: true,
      },
    }),
    getGlobalInvoiceCharges(),
    prisma.invoice.findMany({ where: { period: { code: period } }, select: { studentId: true } }),
    getServiceTaxRate(),
    invoiceNumberIssuer(period),
  ]);

  const alreadyBilled = new Set(already.map((row) => row.studentId));
  const due = schedules.filter((schedule) => !alreadyBilled.has(schedule.studentId));
  if (due.length === 0) return { billedCount: 0, billedNames: [] };

  const chargesByStudent = await chargesForStudents(due.map((schedule) => schedule.studentId));
  const billedNames: string[] = [];

  for (const schedule of due) {
    const row = chargesByStudent.get(schedule.studentId);
    if (!row || row.subtotal <= 0) continue;

    const perInvoiceCharges: ResolvedCharge[] = schedule.invoiceScheduleLines.map((line) => ({
      label: line.description,
      amount: Number(line.unitAmount) * line.quantity,
    }));
    const tax = serviceTaxCharge(row.subtotal, taxRate);
    const resolved = [
      ...(tax ? [tax] : []),
      ...resolveCharges(row.subtotal, global.charges),
      ...perInvoiceCharges,
    ];
    const total = Math.max(0, row.subtotal + sumCharges(resolved));
    const monthsRemaining = schedule.monthsRemaining - 1;

    await withInvoiceNumber(issue, (invoiceNumber) =>
      prisma.$transaction(async (tx) => {
        await tx.invoice.create({
          data: {
            invoiceNumber,
            studentId: schedule.studentId,
            periodId,
            subtotal: row.subtotal,
            total,
            currency: "MYR",
            chargesSnapshot: resolved as unknown as Prisma.InputJsonValue,
            dueDate: options.dueDate,
            note: options.note || null,
            createdById: schedule.createdById,
            autoBilled: true,
            lines: { create: row.lines },
          },
        });
        await tx.invoiceSchedule.update({
          where: { id: schedule.id },
          data: {
            monthsRemaining,
            lastBilledPeriodId: periodId,
            active: monthsRemaining > 0,
          },
        });
      }),
    );

    billedNames.push(row.name);
  }

  return { billedCount: billedNames.length, billedNames };
}
