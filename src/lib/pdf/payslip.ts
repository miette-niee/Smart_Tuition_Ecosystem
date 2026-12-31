import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";

export interface PayslipPdfData {
  centerName: string;
  centerPhone: string | null;
  centerEmail: string | null;
  centerAddress: string | null;
  reference: string;
  period: string;
  periodRange: string;
  generatedOn: Date;
  staffName: string;
  roleLabel: string;
  homeAddress: string;
  subjectsTaught: string;
  bankName: string | null;
  baseSalary: number;
  allowance: number;
  allowanceNote: string | null;
  overtimeAmount: number;
  overtimeNote: string | null;
  claimsTotal: number;
  deduction: number;
  deductionNote: string | null;
  employeeEpf: number;
  employerEpf: number;
  employeeSocso: number;
  employerSocso: number;
  employeeEis: number;
  employerEis: number;
  netPay: number;
  status: "PAID" | "UNPAID";
  paidAt: Date | null;
  daysAttended: number;
  workingDays: number;
  leaveDays: number;
  annualLeaveRemaining: number;
  medicalLeaveRemaining: number;
  verifyUrl: string;
}

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;

const INK = rgb(0.11, 0.11, 0.13);
const SECONDARY = rgb(0.42, 0.44, 0.49);
const BORDER = rgb(0.85, 0.86, 0.88);
const GREEN = rgb(0.09, 0.55, 0.29);
const RED = rgb(0.75, 0.15, 0.15);
const SURFACE = rgb(0.96, 0.97, 0.97);
const BANNER_TEXT = rgb(0.98, 0.98, 0.99);
const BANNER_SUBTEXT = rgb(0.78, 0.79, 0.83);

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

function drawLine(page: PDFPage, y: number, color = BORDER) {
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, thickness: 1, color });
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

function wrapText(text: string, maxWidth: number, size: number, font: PDFFont): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function drawRow(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  rightX: number,
  y: number,
  font: PDFFont,
  bold: PDFFont,
  valueColor: ReturnType<typeof rgb> = INK,
) {
  page.drawText(label, { x, y, size: 9.5, font, color: SECONDARY });
  drawRightAligned(page, value, rightX, y, 10, bold, valueColor);
}

export async function generatePayslipPdf(data: PayslipPdfData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const contentRight = PAGE_WIDTH - MARGIN;

  const bannerHeight = 64;
  const bannerTop = PAGE_HEIGHT;
  page.drawRectangle({ x: 0, y: bannerTop - bannerHeight, width: PAGE_WIDTH, height: bannerHeight, color: INK });

  const bannerMidY = bannerTop - bannerHeight / 2;
  page.drawText(data.centerName, { x: MARGIN, y: bannerMidY - 3, size: 18, font: bold, color: BANNER_TEXT });

  const title = "PAYSLIP";
  drawRightAligned(page, title, contentRight, bannerMidY + 6, 18, bold, BANNER_TEXT);
  drawRightAligned(page, `# ${data.reference}`, contentRight, bannerMidY - 10, 9.5, font, BANNER_SUBTEXT);

  let y = bannerTop - bannerHeight - 34;

  const infoRows: [string, string][] = [
    ["Payee Name", data.staffName],
    ["Position", data.roleLabel],
    ["Address", data.homeAddress || "—"],
    ...(data.subjectsTaught ? ([["Subject Taught", data.subjectsTaught]] as [string, string][]) : []),
    ["Pay Period", data.periodRange],
  ];
  const infoValueMaxWidth = contentRight - MARGIN - 110;
  for (const [label, value] of infoRows) {
    const lines = wrapText(value, infoValueMaxWidth, 10.5, font);
    page.drawText(label, { x: MARGIN, y, size: 9.5, font: bold, color: SECONDARY });
    for (const line of lines) {
      drawRightAligned(page, line, contentRight, y, 10.5, font, INK);
      y -= 15;
    }
    y -= 3;
  }

  y -= 10;
  drawLine(page, y);
  y -= 26;

  page.drawText("EARNINGS", { x: MARGIN, y, size: 9, font: bold, color: SECONDARY });
  y -= 20;

  drawRow(
    page,
    "Gross Pay",
    `RM ${formatAmount(data.baseSalary + data.allowance + data.overtimeAmount + data.claimsTotal)}`,
    MARGIN,
    contentRight,
    y,
    font,
    bold,
  );
  y -= 18;
  if (data.allowance > 0) {
    drawRow(
      page,
      data.allowanceNote ? `Allowance (${data.allowanceNote})` : "Allowance",
      `RM ${formatAmount(data.allowance)}`,
      MARGIN,
      contentRight,
      y,
      font,
      font,
      GREEN,
    );
    y -= 18;
  }
  if (data.overtimeAmount > 0) {
    drawRow(
      page,
      data.overtimeNote ? `Overtime (${data.overtimeNote})` : "Overtime",
      `RM ${formatAmount(data.overtimeAmount)}`,
      MARGIN,
      contentRight,
      y,
      font,
      font,
      GREEN,
    );
    y -= 18;
  }
  if (data.claimsTotal > 0) {
    drawRow(
      page,
      "Approved Claims",
      `RM ${formatAmount(data.claimsTotal)}`,
      MARGIN,
      contentRight,
      y,
      font,
      font,
      GREEN,
    );
    y -= 18;
  }
  if (data.deduction > 0) {
    drawRow(
      page,
      data.deductionNote || "Unpaid leave",
      `-RM ${formatAmount(data.deduction)}`,
      MARGIN,
      contentRight,
      y,
      font,
      font,
      RED,
    );
    y -= 18;
  }

  y -= 8;
  drawLine(page, y, INK);
  y -= 24;

  page.drawText("Net Pay", { x: MARGIN, y, size: 14, font: bold, color: INK });
  drawRightAligned(page, `RM ${formatAmount(data.netPay)}`, contentRight, y, 14, bold, GREEN);
  y -= 16;
  if (data.status === "UNPAID") {
    drawRightAligned(page, "NOT YET PAID", contentRight, y, 9, bold, RED);
  } else if (data.paidAt) {
    drawRightAligned(page, `Paid ${formatDateLong(data.paidAt)}`, contentRight, y, 8.5, font, SECONDARY);
  }
  y -= 34;

  const columnGap = 24;
  const columnWidth = (contentRight - MARGIN - columnGap) / 2;
  const employerX = MARGIN;
  const employeeX = MARGIN + columnWidth + columnGap;
  const employerRight = employerX + columnWidth;
  const employeeRight = employeeX + columnWidth;

  page.drawText("EMPLOYER CONTRIBUTIONS", { x: employerX, y, size: 8.5, font: bold, color: SECONDARY });
  page.drawText("EMPLOYEE CONTRIBUTIONS", { x: employeeX, y, size: 8.5, font: bold, color: SECONDARY });
  y -= 8;
  drawLine(page, y);
  const contributionsTop = y;

  const employerRows: [string, string][] = [
    ["EPF", formatAmount(data.employerEpf)],
    ["SOCSO", formatAmount(data.employerSocso)],
    ["EIS", formatAmount(data.employerEis)],
  ];
  const employeeRows: [string, string][] = [
    ["EPF", formatAmount(data.employeeEpf)],
    ["SOCSO", formatAmount(data.employeeSocso)],
    ["EIS", formatAmount(data.employeeEis)],
  ];

  let employerY = contributionsTop;
  for (const [label, amount] of employerRows) {
    employerY -= 20;
    page.drawText(label, { x: employerX, y: employerY, size: 10, font, color: INK });
    drawRightAligned(page, amount, employerRight, employerY, 10, font, SECONDARY);
  }
  let employeeY = contributionsTop;
  for (const [label, amount] of employeeRows) {
    employeeY -= 20;
    page.drawText(label, { x: employeeX, y: employeeY, size: 10, font, color: INK });
    drawRightAligned(page, `-${amount}`, employeeRight, employeeY, 10, font, RED);
  }

  page.drawText("Paid on top, not deducted from your pay", {
    x: employerX,
    y: employerY - 14,
    size: 7.5,
    font,
    color: SECONDARY,
  });

  y = Math.min(employerY, employeeY) - 30;

  page.drawText("LEAVE BALANCE REMAINING", { x: MARGIN, y, size: 9, font: bold, color: SECONDARY });
  y -= 8;
  drawLine(page, y);
  y -= 20;

  const tileGap = 10;
  const tileWidth = (contentRight - MARGIN - tileGap) / 2;
  const tileHeight = 48;
  const leaveEntries: [string, number][] = [
    ["Annual", data.annualLeaveRemaining],
    ["Medical", data.medicalLeaveRemaining],
  ];
  leaveEntries.forEach(([label, remaining], index) => {
    const x = MARGIN + index * (tileWidth + tileGap);
    page.drawRectangle({
      x,
      y: y - tileHeight,
      width: tileWidth,
      height: tileHeight,
      color: SURFACE,
      borderColor: BORDER,
      borderWidth: 1,
    });
    page.drawText(label, { x: x + 14, y: y - 20, size: 9, font: bold, color: SECONDARY });
    page.drawText(`${remaining} day${remaining === 1 ? "" : "s"}`, {
      x: x + 14,
      y: y - 38,
      size: 13,
      font: bold,
      color: INK,
    });
  });
  y -= tileHeight + 30;

  const qrSize = 84;
  const qrPng = await QRCode.toBuffer(data.verifyUrl, { margin: 1, width: qrSize * 4 });
  const qrImage = await doc.embedPng(qrPng);
  const qrY = Math.max(y - qrSize, 110);
  page.drawImage(qrImage, { x: MARGIN, y: qrY, width: qrSize, height: qrSize });
  page.drawText("Scan to verify this payslip is genuine", {
    x: MARGIN + qrSize + 12,
    y: qrY + qrSize - 14,
    size: 9,
    font: bold,
    color: SECONDARY,
  });
  page.drawText("This confirms the document only — pay details are never", {
    x: MARGIN + qrSize + 12,
    y: qrY + qrSize - 30,
    size: 8.5,
    font,
    color: SECONDARY,
  });
  page.drawText("shown to whoever scans it.", {
    x: MARGIN + qrSize + 12,
    y: qrY + qrSize - 42,
    size: 8.5,
    font,
    color: SECONDARY,
  });
  if (data.bankName) {
    page.drawText(`Paid to: ${data.bankName}`, {
      x: MARGIN + qrSize + 12,
      y: qrY + qrSize - 58,
      size: 8.5,
      font,
      color: SECONDARY,
    });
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

  page.drawText(
    "This document is computer-generated and does not require a signature.",
    { x: MARGIN, y: footerY, size: 8, font, color: SECONDARY },
  );

  return doc.save();
}
