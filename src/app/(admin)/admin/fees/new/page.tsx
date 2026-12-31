import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listGradeLevels } from "@/services/queries/common";
import { getGlobalInvoiceCharges, getServiceTaxRate } from "@/services/queries/settings";
import { getSettings } from "@/services/queries/admin";
import { getStudentCharges } from "@/services/billing/charges";
import { nextBillingPeriod, defaultDueDateForPeriod } from "@/services/billing/periods";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { StudentInvoiceForm } from "./StudentInvoiceForm";

export default async function NewInvoicePage() {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const period = nextBillingPeriod();

  const [charges, levels, global, scheduled, siblingDiscountPercentRow, serviceTaxRatePercent, { settings }] =
    await Promise.all([
      getStudentCharges(),
      listGradeLevels(),
      getGlobalInvoiceCharges(),
      prisma.invoiceSchedule.findMany({ where: { active: true }, select: { studentId: true } }),
      prisma.systemSetting.findUnique({ where: { key: "sibling_discount_percent" }, select: { value: true } }),
      getServiceTaxRate(),
      getSettings(),
    ]);

  const scheduledIds = new Set(scheduled.map((row) => row.studentId));
  const siblingDiscountPercent = Number(siblingDiscountPercentRow?.value ?? 10) || 10;

  const byKey = new Map(settings.map((setting) => [setting.key, setting.value]));
  const centerName = byKey.get("center_name") || "Bright Path Tuition";
  const paymentTerms =
    byKey.get("invoice_payment_terms") ||
    (Number(byKey.get("late_fee_per_day")) > 0
      ? `Payment is due by the date above. A late fee of RM ${byKey.get("late_fee_per_day")} per day applies to any balance still unpaid after the due date.`
      : "Payment is due by the date above.");
  const footerNote =
    byKey.get("invoice_footer_note") || "This document is computer-generated and does not require a signature.";

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/admin/fees"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Fee Management
          </Link>
        }
        title="New Invoice"
        description="Search a student, preview exactly what they'd be billed, then raise next month's invoice once — or set it to repeat automatically."
      />

      <StudentInvoiceForm
        students={charges.map((row) => ({
          id: row.studentId,
          name: row.name,
          levelCode: row.levelCode,
          levelLabel: row.levelLabel,
          billedPeriods: row.billedPeriods,
          lines: row.lines.map((line) => ({
            description: line.description,
            quantity: line.quantity,
            unitAmount: line.unitAmount,
            lineTotal: line.lineTotal,
          })),
          subtotal: row.subtotal,
          siblingCount: row.siblingCount,
          hasSchedule: scheduledIds.has(row.studentId),
        }))}
        levels={levels.map((level) => ({ value: level.code, label: level.label }))}
        period={period}
        defaultDueDate={defaultDueDateForPeriod(period)}
        globalCharges={global.charges.filter((charge) => charge.enabled)}
        siblingDiscountPercent={siblingDiscountPercent}
        serviceTaxRatePercent={serviceTaxRatePercent}
        centerName={centerName}
        paymentTerms={paymentTerms}
        footerNote={footerNote}
      />
    </>
  );
}
