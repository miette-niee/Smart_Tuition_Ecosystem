"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import {
  getPayrollForPeriod,
  resolvePayrollComponentIds,
  buildPayslipLineInputs,
  computeGrossAndEmployerCost,
  type PayrollRow,
} from "@/services/queries/payroll";
import { findOrCreateMonthPeriod } from "@/services/periods";
import { setOvertimeRateSettings } from "@/services/payroll/overtime";
import {
  payslipReferenceIssuer,
  withPayslipReference,
} from "@/services/payroll/reference";
import { fail, guarded, ok, type ActionResult } from "./result";

async function upsertStagedPayslip(
  userId: string,
  periodId: string,
  row: PayrollRow,
  status: "PAID" | "UNPAID",
  paidAt: Date | null,
  componentIds: Awaited<ReturnType<typeof resolvePayrollComponentIds>>,
): Promise<void> {
  const lines = buildPayslipLineInputs(row);
  const { grossPay, employerCost } = computeGrossAndEmployerCost(row);

  await prisma.$transaction(async (tx) => {
    const payslip = await tx.payslip.upsert({
      where: { userId_periodId: { userId, periodId } },
      create: {
        userId,
        periodId,
        role: row.role,
        netPay: row.netPay,
        grossPay,
        employerCost,
        status,
        paidAt,
      },
      update: { netPay: row.netPay, grossPay, employerCost, status, paidAt },
      select: { id: true },
    });
    await tx.payslipLine.deleteMany({ where: { payslipId: payslip.id } });
    await tx.payslipLine.createMany({
      data: lines.map((line, index) => ({
        payslipId: payslip.id,
        componentId: componentIds[line.code],
        amount: line.amount,
        note: line.note ?? null,
        sortOrder: index,
      })),
    });
  });
}

export async function setPayslipStatus(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const userId = String(formData.get("userId") ?? "");
    const period = String(formData.get("period") ?? "");
    const status = String(formData.get("status") ?? "");
    if (!userId || !period) return fail("Missing who or which period.");
    if (status !== "PAID" && status !== "UNPAID") {
      return fail("That status could not be read.");
    }

    const periodId = await findOrCreateMonthPeriod(period);
    const existing = await prisma.payslip.findUnique({
      where: { userId_periodId: { userId, periodId } },
    });
    if (existing?.generatedAt) {
      return fail("This payslip has already been generated — its figures are locked.");
    }

    const rows = await getPayrollForPeriod(period);
    const row = rows.find((candidate) => candidate.id === userId);
    if (!row) return fail("That person is not on payroll.");

    const now = new Date();
    await upsertStagedPayslip(
      userId,
      periodId,
      row,
      status,
      status === "PAID" ? now : null,
      await resolvePayrollComponentIds(),
    );

    revalidatePath("/admin/payroll");
    return ok(status === "PAID" ? "Marked paid." : "Marked unpaid.");
  });
}

export async function markAllPaidForPeriod(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const period = String(formData.get("period") ?? "");
    if (!period) return fail("Missing period.");

    const [periodId, rows, componentIds] = await Promise.all([
      findOrCreateMonthPeriod(period),
      getPayrollForPeriod(period),
      resolvePayrollComponentIds(),
    ]);
    const now = new Date();
    const due = rows.filter((row) => !row.generatedAt && row.status !== "PAID");
    for (const row of due) {
      await upsertStagedPayslip(row.id, periodId, row, "PAID", now, componentIds);
    }
    const updated = due.length;

    revalidatePath("/admin/payroll");
    return ok(
      updated > 0
        ? `Marked ${updated} staff member${updated === 1 ? "" : "s"} paid.`
        : "Everyone for this period is already marked paid.",
    );
  });
}

export async function generatePayrollForPeriod(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const period = String(formData.get("period") ?? "");
    if (!period) return fail("Missing period.");

    const periodId = await findOrCreateMonthPeriod(period);
    const toGenerate = await prisma.payslip.findMany({
      where: { periodId, status: "PAID", generatedAt: null },
    });
    if (toGenerate.length === 0) {
      return fail("Nobody is marked Paid for this period yet — mark them paid first.");
    }

    const issue = await payslipReferenceIssuer(period);
    const now = new Date();

    for (const slip of toGenerate) {
      await withPayslipReference(issue, (reference) =>
        prisma.payslip.update({
          where: { id: slip.id },
          data: { reference, generatedAt: now, generatedById: user.id },
        }),
      );
    }

    revalidatePath("/admin/payroll");
    revalidatePath("/", "layout");
    const generated = toGenerate.length;
    return ok(`Generated ${generated} payslip${generated === 1 ? "" : "s"}.`);
  });
}

function parseOptionalRate(raw: FormDataEntryValue | null): number | null | "invalid" {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) && value > 0 ? value : "invalid";
}

export async function setOvertimeRates(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const belowThresholdRateRm = parseOptionalRate(formData.get("belowThresholdRateRm"));
    const belowThresholdMultiplier = parseOptionalRate(formData.get("belowThresholdMultiplier"));
    const aboveThresholdRateRm = parseOptionalRate(formData.get("aboveThresholdRateRm"));
    const aboveThresholdMultiplier = parseOptionalRate(formData.get("aboveThresholdMultiplier"));
    if (
      belowThresholdRateRm === "invalid" ||
      belowThresholdMultiplier === "invalid" ||
      aboveThresholdRateRm === "invalid" ||
      aboveThresholdMultiplier === "invalid"
    ) {
      return fail("Enter a positive number, or leave a field blank to use its default.");
    }

    await setOvertimeRateSettings(
      { belowThresholdRateRm, belowThresholdMultiplier, aboveThresholdRateRm, aboveThresholdMultiplier },
      user.id,
    );

    revalidatePath("/admin/settings/payroll");
    return ok("Overtime rates saved.");
  });
}
