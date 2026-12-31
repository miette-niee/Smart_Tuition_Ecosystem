import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getInvoiceDetail, getSettings } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { EditInvoiceForm, type EditableInvoice } from "./EditInvoiceForm";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { invoiceId } = await params;

  const [invoice, { settings }] = await Promise.all([
    getInvoiceDetail(invoiceId),
    getSettings(),
  ]);
  if (!invoice) notFound();

  const byKey = new Map(settings.map((setting) => [setting.key, setting.value]));
  const centerName = byKey.get("center_name") || "Bright Path Tuition";
  const paymentTerms =
    byKey.get("invoice_payment_terms") ||
    (Number(byKey.get("late_fee_per_day")) > 0
      ? `Payment is due by the date above. A late fee of RM ${byKey.get("late_fee_per_day")} per day applies to any balance still unpaid after the due date.`
      : "Payment is due by the date above.");
  const footerNote =
    byKey.get("invoice_footer_note") || "This document is computer-generated and does not require a signature.";

  const editable: EditableInvoice = {
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    period: invoice.period,
    issuedOn: invoice.issuedOn,
    dueDate: invoice.dueDate,
    status: invoice.status,
    studentName: invoice.student.user.name,
    studentLevelLabel: invoice.student.gradeLevel.label,
    subtotal: invoice.subtotal,
    taxRate: invoice.taxRate,
    lines: invoice.lines,
    chargesSnapshot:
      (invoice.chargesSnapshot as { label: string; amount: number }[] | null) ?? [],
  };

  return (
    <>
      <PageHeader
        back={
          <Link
            href={`/admin/fees/${invoice.id}`}
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {invoice.student.user.name}
          </Link>
        }
        title="Edit Invoice"
        description="Update the status, charges, and due date — the frozen line items underneath stay as they were when this invoice was raised."
      />

      <EditInvoiceForm
        invoice={editable}
        centerName={centerName}
        paymentTerms={paymentTerms}
        footerNote={footerNote}
      />
    </>
  );
}
