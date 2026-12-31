import { getObject } from "@/lib/storage";
import { uploadKey } from "@/lib/uploads";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/models/db/prisma";
import { getLateFeePerDay, getGlobalInvoiceCharges } from "@/services/queries/settings";
import { generateInvoicePdf } from "@/lib/pdf/invoice";
import { buildInvoiceTemplateData, fillInvoiceTemplate, InvoiceTemplateError } from "@/lib/invoice-template";
import { resolveCharges, sumCharges, type ResolvedCharge } from "@/lib/invoice-charges";

export async function renderInvoiceDocument({
  invoiceId,
  requestedType,
  parentName,
  assertAccess,
}: {
  invoiceId: string;
  requestedType: string | null;
  parentName: string | null;
  assertAccess: (studentId: string) => Promise<void>;
}): Promise<NextResponse> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      lines: true,
      payments: { include: { paymentMethod: true }, orderBy: { receivedOn: "asc" } },
      student: { include: { user: true, gradeLevel: true } },
      period: { select: { code: true } },
    },
  });
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  await assertAccess(invoice.studentId);

  const documentType: "invoice" | "receipt" = requestedType === "receipt" ? "receipt" : "invoice";
  if (documentType === "receipt" && invoice.payments.length === 0 && invoice.status !== "PAID") {
    return NextResponse.json({ error: "No payment recorded on this invoice yet." }, { status: 400 });
  }

  const settingKeys = [
    "center_name",
    "center_phone",
    "center_email",
    "center_address",
    "center_slogan",
    "invoice_payment_terms",
    "invoice_footer_note",
    "invoice_template_url",
  ];
  const [settingRows, lateFeePerDay, global] = await Promise.all([
    prisma.systemSetting.findMany({ where: { key: { in: settingKeys } } }),
    getLateFeePerDay(),
    getGlobalInvoiceCharges(),
  ]);
  const settings = Object.fromEntries(settingRows.map((row) => [row.key, row.value]));

  const subtotal = Number(invoice.subtotal);
  const charges: ResolvedCharge[] =
    invoice.chargesSnapshot !== null
      ? (invoice.chargesSnapshot as unknown as ResolvedCharge[])
      : resolveCharges(subtotal, global.charges);
  const total =
    invoice.chargesSnapshot !== null
      ? Number(invoice.total)
      : charges.length > 0
        ? subtotal + sumCharges(charges)
        : Number(invoice.total);

  const payments =
    invoice.payments.length > 0
      ? invoice.payments.map((payment) => ({
          amount: Number(payment.amount),
          methodLabel: payment.paymentMethod.label,
          reference: payment.reference,
          receivedOn: payment.receivedOn,
        }))
      : documentType === "receipt"
        ? [
            {
              amount: Number(invoice.total),
              methodLabel: "Marked paid by center",
              reference: null,
              receivedOn: invoice.paidAt ?? invoice.updatedAt,
            },
          ]
        : [];

  const commonData = {
    centerName: settings.center_name || "Bright Path Tuition",
    centerPhone: settings.center_phone || null,
    centerEmail: settings.center_email || null,
    centerAddress: settings.center_address || null,
    slogan: settings.center_slogan || "",
    invoiceNumber: invoice.invoiceNumber,
    period: invoice.period.code,
    issuedOn: invoice.issuedOn,
    dueDate: invoice.dueDate,
    status: invoice.status,
    studentName: invoice.student.user.name,
    standard: invoice.student.gradeLevel.label,
    parentName,
    lines: invoice.lines.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      unitAmount: Number(line.unitAmount),
      lineTotal: Number(line.lineTotal),
    })),
    subtotal,
    charges,
    total,
    currency: invoice.currency,
    lateFeePerDay,
    paymentTermsOverride: settings.invoice_payment_terms || "",
    footerNote:
      settings.invoice_footer_note || "This document is computer-generated and does not require a signature.",
    payments,
    documentType,
  };

  if (settings.invoice_template_url) {
    const storedName = path.basename(settings.invoice_template_url);
    const templateBytes = await getObject(uploadKey("invoice-templates", storedName));
    if (templateBytes) {
      try {
        const filled = fillInvoiceTemplate(templateBytes, buildInvoiceTemplateData(commonData));
        const filename = `${documentType === "receipt" ? "Receipt" : "Invoice"}-${invoice.invoiceNumber}.docx`;
        return new NextResponse(new Uint8Array(filled), {
          status: 200,
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "Cache-Control": "private, no-store",
          },
        });
      } catch (error) {
        console.error("Invoice template fill failed:", error instanceof InvoiceTemplateError ? error.message : error);
      }
    }
  }

  const pdfBytes = await generateInvoicePdf(commonData);
  const filename = `${documentType === "receipt" ? "Receipt" : "Invoice"}-${invoice.invoiceNumber}.pdf`;

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
