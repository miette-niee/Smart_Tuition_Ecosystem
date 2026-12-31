import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { monthLabel } from "@/lib/format";

export interface InvoiceTemplateLine {
  description: string;
  quantity: number;
  unit_amount: string;
  line_total: string;
}

export interface InvoiceTemplateCharge {
  label: string;
  amount: string;
}

export interface InvoiceTemplateData {
  tuition_centre_name: string;
  center_phone: string;
  center_email: string;
  center_address: string;
  document_title: string;
  invoice_number: string;
  billing_period: string;
  issued_on: string;
  due_on: string;
  status: string;
  bill_to: string;
  student_standard: string;
  slogan: string;
  lines: InvoiceTemplateLine[];
  subtotal_amount: string;
  charges: InvoiceTemplateCharge[];
  total_amount: string;
  currency: string;
  payment_terms: string;
  footer_note: string;
}

export class InvoiceTemplateError extends Error {}

export function fillInvoiceTemplate(templateBytes: Buffer, data: InvoiceTemplateData): Buffer {
  let zip: PizZip;
  try {
    zip = new PizZip(templateBytes);
  } catch {
    throw new InvoiceTemplateError("That file isn't a valid Word document.");
  }

  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => "",
    delimiters: { start: "{{", end: "}}" },
  });

  try {
    doc.render(data as unknown as Record<string, unknown>);
  } catch (error) {
    const detail =
      error instanceof Error && "properties" in error
        ? String((error as { properties?: { explanation?: string } }).properties?.explanation ?? error.message)
        : "unknown error";
    throw new InvoiceTemplateError(`The template has a placeholder problem: ${detail}`);
  }

  return doc.getZip().generate({ type: "nodebuffer" });
}

function formatDateLong(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function formatAmount(value: number): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function humaniseStatus(status: string): string {
  return status
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

export function buildInvoiceTemplateData(input: {
  centerName: string;
  centerPhone: string | null;
  centerEmail: string | null;
  centerAddress: string | null;
  slogan: string;
  invoiceNumber: string;
  period: string;
  issuedOn: Date;
  dueDate: Date;
  status: string;
  studentName: string;
  standard: string;
  parentName: string | null;
  lines: { description: string; quantity: number; unitAmount: number; lineTotal: number }[];
  subtotal: number;
  charges: { label: string; amount: number }[];
  total: number;
  currency: string;
  paymentTermsOverride: string;
  lateFeePerDay: number;
  footerNote: string;
  documentType: "invoice" | "receipt";
}): InvoiceTemplateData {
  return {
    tuition_centre_name: input.centerName,
    center_phone: input.centerPhone ?? "",
    center_email: input.centerEmail ?? "",
    center_address: input.centerAddress ?? "",
    document_title: input.documentType === "receipt" ? "RECEIPT" : "INVOICE",
    invoice_number: input.invoiceNumber,
    billing_period: monthLabel(input.period),
    issued_on: formatDateLong(input.issuedOn),
    due_on: formatDateLong(input.dueDate),
    status: humaniseStatus(input.status),
    bill_to: [input.studentName, input.parentName].filter(Boolean).join(" / "),
    student_standard: input.standard,
    slogan: input.slogan,
    lines: input.lines.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      unit_amount: formatAmount(line.unitAmount),
      line_total: formatAmount(line.lineTotal),
    })),
    subtotal_amount: formatAmount(input.subtotal),
    charges: input.charges.map((charge) => ({
      label: charge.label,
      amount: `${charge.amount < 0 ? "-" : ""}${formatAmount(Math.abs(charge.amount))}`,
    })),
    total_amount: `${input.currency} ${formatAmount(input.total)}`,
    currency: input.currency,
    payment_terms:
      input.paymentTermsOverride ||
      (input.lateFeePerDay > 0
        ? `Payment is due by the date above. A late fee of RM ${formatAmount(input.lateFeePerDay)} per day applies to any balance still unpaid after the due date.`
        : "Payment is due by the date above."),
    footer_note: input.footerNote,
  };
}
