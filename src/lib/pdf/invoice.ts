import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { monthLabel } from "@/lib/format";

export interface InvoicePdfLine {
  description: string;
  quantity: number;
  unitAmount: number;
  lineTotal: number;
}

export interface InvoicePdfPayment {
  amount: number;
  methodLabel: string;
  reference: string | null;
  receivedOn: Date;
}

export interface InvoiceCharge {
  label: string;
  amount: number;
}

export interface InvoicePdfData {
  centerName: string;
  centerPhone: string | null;
  centerEmail: string | null;
  centerAddress: string | null;
  invoiceNumber: string;
  period: string;
  issuedOn: Date;
  dueDate: Date;
  status: "PAID" | "UNPAID" | "OVERDUE" | "PARTIALLY_PAID" | string;
  studentName: string;
  standard: string;
  parentName: string | null;
  lines: InvoicePdfLine[];
  subtotal: number;
  charges: InvoiceCharge[];
  total: number;
  currency: string;
  lateFeePerDay: number;
  paymentTermsOverride: string;
  footerNote: string;
  payments: InvoicePdfPayment[];
  documentType: "invoice" | "receipt";
}

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;

const INK = rgb(0.11, 0.11, 0.13);
const SECONDARY = rgb(0.42, 0.44, 0.49);
const BORDER = rgb(0.85, 0.86, 0.88);
const GREEN = rgb(0.09, 0.55, 0.29);
const SURFACE = rgb(0.96, 0.97, 0.97);

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatDateLong(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function formatAmount(value: number): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export async function generateInvoicePdf(data: InvoicePdfData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let y = PAGE_HEIGHT - MARGIN;
  const documentTitle = data.documentType === "receipt" ? "RECEIPT" : "INVOICE";

  page.drawText(data.centerName, { x: MARGIN, y, size: 18, font: bold, color: INK });
  page.drawText(documentTitle, {
    x: PAGE_WIDTH - MARGIN - bold.widthOfTextAtSize(documentTitle, 20),
    y,
    size: 20,
    font: bold,
    color: INK,
  });
  y -= 18;
  const numberLine = `# ${data.invoiceNumber}`;
  page.drawText(numberLine, {
    x: PAGE_WIDTH - MARGIN - font.widthOfTextAtSize(numberLine, 10),
    y,
    size: 10,
    font,
    color: SECONDARY,
  });
  y -= 14;

  drawLine(page, y);
  y -= 28;

  const leftX = MARGIN;
  const detailsBlockWidth = 190;
  const rightX = PAGE_WIDTH - MARGIN - detailsBlockWidth;

  page.drawText("BILLED TO", { x: leftX, y, size: 9, font: bold, color: SECONDARY });
  page.drawText("INVOICE DETAILS", { x: rightX, y, size: 9, font: bold, color: SECONDARY });
  y -= 16;

  const billedToName = [data.studentName, data.parentName].filter(Boolean).join(" / ");
  const detailRows: [string, string][] = [
    ["Billing Period", monthLabel(data.period)],
    ["Issued On", formatDateLong(data.issuedOn)],
    ["Due On", formatDateLong(data.dueDate)],
    ["Status", humaniseStatus(data.status)],
    ...(data.documentType === "receipt" && data.payments.length > 0
      ? ([["Paid By", data.payments[data.payments.length - 1].methodLabel]] as [string, string][])
      : []),
  ];

  let leftY = y;
  page.drawText(billedToName, { x: leftX, y: leftY, size: 11, font: bold, color: INK });
  leftY -= 14;
  page.drawText(data.standard, { x: leftX, y: leftY, size: 10, font, color: SECONDARY });
  leftY -= 14;

  const detailsRight = PAGE_WIDTH - MARGIN;
  const labelWidth = 82;
  let rightY = y;
  for (const [label, value] of detailRows) {
    page.drawText(label, { x: rightX, y: rightY, size: 10, font, color: SECONDARY });
    page.drawText(":", { x: rightX + labelWidth, y: rightY, size: 10, font, color: SECONDARY });
    drawRightAligned(page, value, detailsRight, rightY, 10, bold, INK);
    rightY -= 15;
  }
  y = Math.min(leftY, rightY) - 14;

  const tableTop = y;
  const tableRight = PAGE_WIDTH - MARGIN;
  const col = { desc: MARGIN, qty: tableRight - 170 };
  const unitColRight = tableRight - 90;

  page.drawRectangle({ x: MARGIN, y: tableTop - 22, width: tableRight - MARGIN, height: 22, color: SURFACE });
  page.drawText("Description", { x: col.desc + 6, y: tableTop - 15, size: 9, font: bold, color: SECONDARY });
  page.drawText("Qty", { x: col.qty, y: tableTop - 15, size: 9, font: bold, color: SECONDARY });
  drawRightAligned(page, "Unit (RM)", unitColRight, tableTop - 15, 9, bold, SECONDARY);
  drawRightAligned(page, "Amount (RM)", tableRight - 6, tableTop - 15, 9, bold, SECONDARY);

  y = tableTop - 22;
  for (const line of data.lines) {
    y -= 20;
    page.drawText(truncate(line.description, 48), { x: col.desc + 6, y, size: 10, font, color: INK });
    page.drawText(String(line.quantity), { x: col.qty, y, size: 10, font, color: INK });
    drawRightAligned(page, formatAmount(line.unitAmount), unitColRight, y, 10, font, INK);
    drawRightAligned(page, formatAmount(line.lineTotal), tableRight - 6, y, 10, font, INK);
  }
  y -= 8;
  drawLine(page, y);
  y -= 20;

  const totalsX = tableRight - 200;
  const rows: [string, string][] = [
    ["Subtotal", formatAmount(data.subtotal)],
    ...data.charges.map(
      (charge): [string, string] => [
        charge.label,
        `${charge.amount < 0 ? "-" : ""}${formatAmount(Math.abs(charge.amount))}`,
      ],
    ),
  ];
  for (const [label, amount] of rows) {
    page.drawText(label, { x: totalsX, y, size: 10, font, color: SECONDARY });
    drawRightAligned(page, amount, tableRight - 6, y, 10, font, INK);
    y -= 16;
  }
  y -= 4;
  page.drawLine({ start: { x: totalsX, y: y + 10 }, end: { x: tableRight, y: y + 10 }, thickness: 0.75, color: INK });
  y -= 20;
  page.drawText("Total", { x: totalsX, y, size: 12, font: bold, color: INK });
  drawRightAligned(page, `RM ${formatAmount(data.total)}`, tableRight - 6, y, 12, bold, INK);
  y -= 36;

  if (data.documentType === "receipt" && data.payments.length > 0) {
    page.drawRectangle({
      x: MARGIN,
      y: y - 14 - data.payments.length * 16,
      width: tableRight - MARGIN,
      height: 30 + data.payments.length * 16,
      color: rgb(0.93, 0.97, 0.94),
    });
    page.drawText("PAYMENT RECEIVED", { x: MARGIN + 10, y: y - 4, size: 10, font: bold, color: GREEN });
    let py = y - 20;
    for (const payment of data.payments) {
      const parts = [
        `RM ${formatAmount(payment.amount)}`,
        payment.methodLabel,
        payment.reference ? `Ref: ${payment.reference}` : null,
        formatDateLong(payment.receivedOn),
      ].filter(Boolean);
      page.drawText(parts.join("  ·  "), { x: MARGIN + 10, y: py, size: 9.5, font, color: INK });
      py -= 16;
    }
    y = py - 8;
  }

  const footerY = 90;
  drawLine(page, footerY + 34);

  const contactParts = [
    data.centerPhone ? `Tel: ${data.centerPhone}` : null,
    data.centerEmail ? `Email: ${data.centerEmail}` : null,
    data.centerAddress ?? null,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    page.drawText(contactParts.join("   ·   "), { x: MARGIN, y: footerY + 16, size: 8.5, font, color: SECONDARY });
  }

  const termsLabel = "Payment Terms:";
  const termsBody =
    data.paymentTermsOverride ||
    (data.lateFeePerDay > 0
      ? `Payment is due by the date above. A late fee of RM ${formatAmount(data.lateFeePerDay)} per day applies to any balance still unpaid after the due date.`
      : "Payment is due by the date above.");
  page.drawText(termsLabel, { x: MARGIN, y: footerY, size: 8.5, font: bold, color: SECONDARY });
  page.drawText(termsBody, {
    x: MARGIN + bold.widthOfTextAtSize(termsLabel, 8.5) + 4,
    y: footerY,
    size: 8.5,
    font,
    color: SECONDARY,
  });

  page.drawText(data.footerNote, {
    x: MARGIN,
    y: footerY - 18,
    size: 8,
    font,
    color: SECONDARY,
  });

  return doc.save();
}

function drawLine(page: PDFPage, y: number) {
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, thickness: 1, color: BORDER });
}

function drawRightAligned(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  size: number,
  font: PDFFont,
  color: ReturnType<typeof rgb>,
) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: rightX - width, y, size, font, color });
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function humaniseStatus(status: string): string {
  return status
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}
