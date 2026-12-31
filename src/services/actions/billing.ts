"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { InvoiceStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { invoiceUpdateSchema } from "@/models/validation/schemas";
import { computeTotals } from "@/services/billing/money";
import { defaultDueDateForPeriod, isSameUtcDay, nextBillingPeriod } from "@/services/billing/periods";
import { chargesForStudents, type ChargeLine } from "@/services/billing/charges";
import { invoiceNumberIssuer, withInvoiceNumber } from "@/services/billing/invoice-number";
import { getServiceTaxRate, getGlobalInvoiceCharges } from "@/services/queries/settings";
import {
  resolveCharges,
  sumCharges,
  parseInvoiceCharges,
  serviceTaxCharge,
  type InvoiceChargeConfig,
} from "@/lib/invoice-charges";
import { formatDate, formatMoney } from "@/lib/format";
import { invoiceRaised, partPaymentReceived, paymentReceived } from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";
import { findOrCreateMonthPeriod } from "@/services/periods";

export async function updateInvoice(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = invoiceUpdateSchema.safeParse({
      id: formData.get("id"),
      status: formData.get("status"),
      amount: formData.get("amount") ?? undefined,
      note: formData.get("note") ?? "",
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: parsed.data.id },
    });
    if (!invoice) return fail("That invoice no longer exists.");

    const totals = computeTotals(
      parsed.data.amount ?? Number(invoice.subtotal),
      formData.get("discountAmount") ?? Number(invoice.discountAmount),
      await getServiceTaxRate(),
    );

    if (totals.subtotal <= 0) {
      return fail("Check the fields below.", {
        amount: "Enter the amount to bill.",
      });
    }

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        status: parsed.data.status,
        subtotal: totals.subtotal,
        discountAmount: totals.discount,
        taxRate: totals.taxRate,
        taxAmount: totals.taxAmount,
        total: totals.total,
        note: parsed.data.note || invoice.note,
        paidAt:
          parsed.data.status === "PAID"
            ? (invoice.paidAt ?? new Date())
            : null,
      },
    });

    revalidatePath("/", "layout");
    return ok("Invoice updated.");
  });
}

export async function updateInvoiceFull(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const result = await guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const statusRaw = String(formData.get("status") ?? "");
    const dueDateInput = String(formData.get("dueDate") ?? "");
    const note = String(formData.get("note") ?? "").trim();
    const charges: InvoiceChargeConfig[] = parseInvoiceCharges(
      String(formData.get("charges") ?? "[]"),
    );

    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice) return fail("That invoice no longer exists.");

    if (!Object.values(InvoiceStatus).includes(statusRaw as InvoiceStatus)) {
      return fail("Check the fields below.", { status: "Choose a status." });
    }
    const status = statusRaw as InvoiceStatus;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDateInput)) {
      return fail("Check the fields below.", { dueDate: "Choose a due date." });
    }

    const totals = computeTotals(
      invoice.subtotal,
      invoice.discountAmount,
      invoice.taxRate,
    );
    const resolvedCharges = resolveCharges(totals.subtotal, charges);
    const total = Math.max(0, totals.total + sumCharges(resolvedCharges));

    await prisma.invoice.update({
      where: { id },
      data: {
        status,
        dueDate: new Date(`${dueDateInput}T00:00:00.000Z`),
        note: note || null,
        taxAmount: totals.taxAmount,
        total,
        chargesSnapshot: resolvedCharges as unknown as Prisma.InputJsonValue,
        paidAt: status === "PAID" ? (invoice.paidAt ?? new Date()) : null,
      },
    });

    if (status !== invoice.status) {
      if (status === "PAID") {
        await paymentReceived(invoice.studentId, {
          amount: formatMoney(total),
          period: invoice.invoiceNumber,
        });
      } else if (status === "PARTIAL") {
        const paid = await prisma.payment.aggregate({
          where: { invoiceId: id },
          _sum: { amount: true },
        });
        const settled = Number(paid._sum.amount ?? 0);
        await partPaymentReceived(invoice.studentId, {
          paid: formatMoney(settled),
          balance: formatMoney(Math.max(0, total - settled)),
          invoiceId: id,
        });
      }
    }

    revalidatePath("/", "layout");
    return ok("Invoice updated.");
  });

  if (result.ok) redirect(`/admin/fees/${id}`);
  return result;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

interface LineOverrides {
  edits?: Record<string, { description: string; amount: number }>;
  removed?: number[];
}

function applyLineOverrides(lines: ChargeLine[], overrides: LineOverrides | undefined): ChargeLine[] {
  if (!overrides) return lines;
  const removed = new Set(overrides.removed ?? []);
  const result: ChargeLine[] = [];
  lines.forEach((line, index) => {
    if (removed.has(index)) return;
    const edit = overrides.edits?.[String(index)];
    if (!edit) {
      result.push(line);
      return;
    }
    const description = edit.description.trim() || line.description;
    const amount = Number.isFinite(edit.amount) && edit.amount >= 0 ? edit.amount : line.lineTotal;
    const quantity = line.quantity || 1;
    result.push({ ...line, description, quantity, unitAmount: roundMoney(amount / quantity), lineTotal: amount });
  });
  return result;
}

function parseLineOverrides(raw: string): Record<string, LineOverrides> {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function retotal(
  subtotal: number,
  invoice: { discountAmount: Prisma.Decimal; taxRate: Prisma.Decimal; chargesSnapshot: unknown },
) {
  const totals = computeTotals(subtotal, invoice.discountAmount, invoice.taxRate);
  const charges = (invoice.chargesSnapshot as { label: string; amount: number }[] | null) ?? [];
  return {
    taxAmount: totals.taxAmount,
    total: Math.max(0, roundMoney(totals.total + sumCharges(charges))),
  };
}

export async function updateInvoiceLineItem(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const invoiceId = String(formData.get("invoiceId") ?? "");
    const lineId = String(formData.get("lineId") ?? "");
    const description = String(formData.get("description") ?? "").trim();
    const amount = Number(String(formData.get("amount") ?? "").replace(/[^0-9.]/g, ""));

    if (!description) {
      return fail("Check the fields below.", { description: "Enter an item name." });
    }
    if (!Number.isFinite(amount) || amount < 0) {
      return fail("Check the fields below.", { amount: "Enter a valid price." });
    }

    const [invoice, line] = await Promise.all([
      prisma.invoice.findUnique({ where: { id: invoiceId } }),
      prisma.invoiceLine.findUnique({ where: { id: lineId } }),
    ]);
    if (!invoice || !line || line.invoiceId !== invoiceId) {
      return fail("That line item no longer exists.");
    }

    const quantity = line.quantity || 1;
    const unitAmount = roundMoney(amount / quantity);

    await prisma.$transaction(async (tx) => {
      await tx.invoiceLine.update({
        where: { id: lineId },
        data: { description, unitAmount, lineTotal: amount },
      });
      const remaining = await tx.invoiceLine.findMany({ where: { invoiceId } });
      const subtotal = roundMoney(remaining.reduce((sum, l) => sum + Number(l.lineTotal), 0));
      const { taxAmount, total } = retotal(subtotal, invoice);
      await tx.invoice.update({ where: { id: invoiceId }, data: { subtotal, taxAmount, total } });
    });

    revalidatePath("/", "layout");
    return ok("Line item updated.");
  });
}

export async function removeInvoiceLineItem(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const invoiceId = String(formData.get("invoiceId") ?? "");
    const lineId = String(formData.get("lineId") ?? "");

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { lines: true },
    });
    if (!invoice) return fail("That invoice no longer exists.");
    const line = invoice.lines.find((l) => l.id === lineId);
    if (!line) return fail("That line item no longer exists.");
    if (invoice.lines.length <= 1) {
      return fail("An invoice needs at least one item — cancel it instead of removing the last one.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.invoiceLine.delete({ where: { id: lineId } });
      const subtotal = roundMoney(
        invoice.lines
          .filter((l) => l.id !== lineId)
          .reduce((sum, l) => sum + Number(l.lineTotal), 0),
      );
      const { taxAmount, total } = retotal(subtotal, invoice);
      await tx.invoice.update({ where: { id: invoiceId }, data: { subtotal, taxAmount, total } });
    });

    revalidatePath("/", "layout");
    return ok("Line item removed from the invoice.");
  });
}

export async function sendPaymentReminder(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      select: { status: true, reminderCount: true, lastRemindedAt: true },
    });
    if (!invoice) return fail("That invoice no longer exists.");

    if (invoice.status === "PAID" || invoice.status === "CANCELLED") {
      return fail("That invoice is settled — nothing to chase.");
    }

    const now = new Date();
    if (invoice.lastRemindedAt && isSameUtcDay(invoice.lastRemindedAt, now)) {
      return fail("Already logged today — this resets at midnight.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { id },
        data: {
          lastRemindedAt: now,
          reminderCount: { increment: 1 },
        },
      });
      await tx.invoiceReminderLog.create({
        data: { invoiceId: id, remindedAt: now, loggedById: admin.id },
      });
    });

    revalidatePath("/", "layout");
    const next = invoice.reminderCount + 1;
    return ok(
      `Reminder logged (${next} so far) and the family notified in-app. Still worth calling using the number above.`,
    );
  });
}

export async function refreshOverdueInvoices(): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const result = await prisma.invoice.updateMany({
      where: { status: "UNPAID", dueDate: { lt: new Date() } },
      data: { status: "OVERDUE" },
    });

    revalidatePath("/", "layout");
    return ok(
      result.count === 0
        ? "No invoices needed updating."
        : `${result.count} invoice${result.count === 1 ? "" : "s"} marked overdue.`,
    );
  });
}

export async function recordFamilyPayment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const invoiceIds = formData.getAll("invoiceIds").map(String).filter(Boolean);
    const paymentMethodId = String(formData.get("paymentMethodId") ?? "");
    const reference = String(formData.get("reference") ?? "").trim();
    const note = String(formData.get("note") ?? "").trim();

    if (invoiceIds.length < 2) {
      return fail("Choose at least two invoices to settle together.");
    }
    if (!paymentMethodId) {
      return fail("Choose how the family paid.");
    }

    const invoices = await prisma.invoice.findMany({
      where: { id: { in: invoiceIds }, deletedAt: null },
    });
    if (invoices.length !== invoiceIds.length) {
      return fail("One of those invoices no longer exists.");
    }
    const alreadySettled = invoices.find(
      (invoice) => invoice.status === "PAID" || invoice.status === "CANCELLED",
    );
    if (alreadySettled) {
      return fail(`${alreadySettled.invoiceNumber} is already settled — refresh and try again.`);
    }

    const receivedOn = new Date();
    const settledInvoices: (typeof invoices)[number][] = [];
    const settled = await prisma.$transaction(async (tx) => {
      const settledNumbers: string[] = [];
      for (const invoice of invoices) {
        const updated = await tx.invoice.updateMany({
          where: { id: invoice.id, status: { notIn: ["PAID", "CANCELLED"] } },
          data: { status: "PAID", paidAt: invoice.paidAt ?? receivedOn },
        });
        if (updated.count === 0) continue;
        await tx.payment.create({
          data: {
            invoiceId: invoice.id,
            amount: invoice.total,
            paymentMethodId,
            reference: reference || null,
            note: note || null,
            receivedOn,
            recordedById: admin.id,
          },
        });
        settledNumbers.push(invoice.invoiceNumber);
        settledInvoices.push(invoice);
      }
      return settledNumbers;
    });

    for (const invoice of settledInvoices) {
      await paymentReceived(invoice.studentId, {
        amount: formatMoney(invoice.total),
        period: invoice.invoiceNumber,
      });
    }

    if (settled.length === 0) {
      return fail("Those invoices were already settled — refresh and try again.");
    }

    revalidatePath("/", "layout");
    return ok(
      `${settled.length} invoice${settled.length === 1 ? "" : "s"} marked paid as one family payment.`,
    );
  });
}

export async function generateInvoicesForStudents(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const studentIds = formData.getAll("studentIds").map(String);
    if (studentIds.length === 0) return fail("Choose at least one student.");
    const scope = String(formData.get("scope") ?? "");
    if (scope !== "once" && scope !== "year") {
      return fail("Choose whether this repeats every month or not.");
    }

    const period = nextBillingPeriod();
    const dueDateInput = String(formData.get("dueDate") ?? "");
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueDateInput)
      ? new Date(`${dueDateInput}T00:00:00.000Z`)
      : new Date(`${defaultDueDateForPeriod(period)}T00:00:00.000Z`);
    const note = String(formData.get("note") ?? "").trim();
    const perInvoiceCharges = parseInvoiceCharges(String(formData.get("charges") ?? "[]"));
    const lineOverridesByStudent = parseLineOverrides(String(formData.get("lineOverrides") ?? "{}"));

    const [periodId, charges, global, taxRate, schedules, alreadyBilled, issue] = await Promise.all([
      findOrCreateMonthPeriod(period),
      chargesForStudents(studentIds),
      getGlobalInvoiceCharges(),
      getServiceTaxRate(),
      prisma.invoiceSchedule.findMany({
        where: { studentId: { in: studentIds } },
        select: { studentId: true },
      }),
      prisma.invoice.findMany({
        where: { studentId: { in: studentIds }, period: { code: period } },
        select: { studentId: true },
      }),
      invoiceNumberIssuer(period),
    ]);
    const scheduledIds = new Set(schedules.map((s) => s.studentId));
    const alreadyIds = new Set(alreadyBilled.map((i) => i.studentId));

    let billed = 0;
    let skipped = 0;
    for (const studentId of studentIds) {
      if (scheduledIds.has(studentId) || alreadyIds.has(studentId)) {
        skipped += 1;
        continue;
      }
      const row = charges.get(studentId);
      if (!row) {
        skipped += 1;
        continue;
      }
      const finalLines = applyLineOverrides(row.lines, lineOverridesByStudent[studentId]);
      const subtotal = roundMoney(finalLines.reduce((sum, line) => sum + line.lineTotal, 0));
      if (finalLines.length === 0 || subtotal <= 0) {
        skipped += 1;
        continue;
      }

      const tax = serviceTaxCharge(subtotal, taxRate);
      const resolvedPerInvoiceCharges = resolveCharges(subtotal, perInvoiceCharges);
      const resolved = [
        ...(tax ? [tax] : []),
        ...resolveCharges(subtotal, global.charges),
        ...resolvedPerInvoiceCharges,
      ];
      const total = Math.max(0, subtotal + sumCharges(resolved));

      await withInvoiceNumber(issue, (invoiceNumber) =>
        prisma.invoice.create({
          data: {
            invoiceNumber,
            studentId,
            periodId,
            subtotal,
            total,
            currency: "MYR",
            chargesSnapshot: resolved as unknown as Prisma.InputJsonValue,
            dueDate,
            note: note || null,
            createdById: admin.id,
            lines: { create: finalLines },
          },
        }),
      );
      await invoiceRaised(studentId, {
        amount: formatMoney(total),
        period,
        due: formatDate(dueDate),
      });

      if (scope === "year") {
        await prisma.invoiceSchedule.create({
          data: {
            studentId,
            monthsRemaining: 11,
            lastBilledPeriodId: periodId,
            createdById: admin.id,
            invoiceScheduleLines: {
              create: resolvedPerInvoiceCharges.map((charge, index) => ({
                description: charge.label,
                unitAmount: charge.amount,
                quantity: 1,
                sortOrder: index,
              })),
            },
          },
        });
      }
      billed += 1;
    }

    if (billed === 0) {
      return fail(
        "Nothing to bill — everyone selected already has an invoice for this month, a recurring schedule, or nothing owed.",
      );
    }

    revalidatePath("/", "layout");
    const billedMessage =
      billed === 1
        ? `Invoice raised for ${period}.`
        : `${billed} invoices raised for ${period}.`;
    const recurringMessage =
      scope === "year"
        ? ` ${billed === 1 ? "This student" : "These students"} will now be billed automatically every month for the rest of the year.`
        : "";
    const skippedMessage = skipped > 0 ? ` ${skipped} skipped (already billed or nothing owed).` : "";
    return ok(`${billedMessage}${recurringMessage}${skippedMessage}`);
  });
}

export async function cancelInvoiceSchedule(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");

    const schedule = await prisma.invoiceSchedule.findUnique({ where: { id } });
    if (!schedule) return fail("That schedule no longer exists.");

    await prisma.invoiceSchedule.update({ where: { id }, data: { active: false } });

    revalidatePath("/", "layout");
    return ok("Recurring billing cancelled for that student.");
  });
}
