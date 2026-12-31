import { getObject } from "@/lib/storage";
import { uploadKey } from "@/lib/uploads";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/models/db/prisma";
import { generatePayslipPdf } from "@/lib/pdf/payslip";
import { buildPayslipTemplateData, fillPayslipTemplate, PayslipTemplateError } from "@/lib/payslip-template";
import {
  getPayslipSummary,
  getLeaveBalanceSummary,
  getTutorSubjectsTaught,
  periodDateRangeLabel,
  readPayslipLines,
} from "@/services/queries/payroll";
import { ROLE_LABEL } from "@/components/layout/nav";

function safeNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function joinAddress(user: {
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postcode: string | null;
}): string {
  return [user.addressLine1, user.addressLine2, [user.postcode, user.city].filter(Boolean).join(" "), user.state]
    .filter(Boolean)
    .join(", ");
}

export async function getPayslipDocumentData(payslipId: string, origin: string) {
  const payslip = await prisma.payslip.findUnique({
    where: { id: payslipId },
    include: {
      user: {
        include: { tutorProfile: true, employmentProfile: true },
      },
      period: { select: { code: true } },
      payslipLines: { include: { component: { select: { code: true } } } },
    },
  });
  if (!payslip || !payslip.generatedAt || !payslip.reference) {
    return null;
  }
  const figures = readPayslipLines(payslip.payslipLines);

  const settingKeys = ["center_name", "center_phone", "center_email", "center_address", "payslip_template_url"];
  const settingRows = await prisma.systemSetting.findMany({ where: { key: { in: settingKeys } } });
  const settings = Object.fromEntries(settingRows.map((row) => [row.key, row.value]));

  const [summary, leaveBalance, subjectsTaught] = await Promise.all([
    getPayslipSummary(payslip.userId, payslip.period.code),
    getLeaveBalanceSummary(payslip.userId, Number(payslip.period.code.split("-")[0])),
    getTutorSubjectsTaught(payslip.user.tutorProfile?.id),
  ]);

  const bankName = payslip.user.employmentProfile?.bankName ?? null;

  const commonData = {
    centerName: settings.center_name || "Bright Path Tuition",
    centerPhone: settings.center_phone || null,
    centerEmail: settings.center_email || null,
    centerAddress: settings.center_address || null,
    reference: payslip.reference,
    period: payslip.period.code,
    periodRange: periodDateRangeLabel(payslip.period.code),
    generatedOn: payslip.generatedAt,
    staffName: payslip.user.name,
    roleLabel: ROLE_LABEL[payslip.role],
    homeAddress: joinAddress(payslip.user),
    subjectsTaught,
    bankName,
    baseSalary: figures.baseSalary,
    allowance: figures.allowance,
    allowanceNote: figures.allowanceNote,
    overtimeAmount: figures.overtimeAmount,
    overtimeNote: figures.overtimeNote,
    claimsTotal: figures.claimsTotal,
    deduction: figures.deduction,
    deductionNote: figures.deductionNote,
    employeeEpf: figures.employeeEpf,
    employerEpf: figures.employerEpf,
    employeeSocso: figures.employeeSocso,
    employerSocso: figures.employerSocso,
    employeeEis: figures.employeeEis,
    employerEis: figures.employerEis,
    netPay: safeNumber(payslip.netPay),
    status: payslip.status,
    paidAt: payslip.paidAt,
    daysAttended: summary.daysAttended,
    workingDays: summary.workingDays,
    leaveDays: summary.leaveDays,
    annualLeaveRemaining: leaveBalance.annual.remaining,
    medicalLeaveRemaining: leaveBalance.medical.remaining,
    verifyUrl: `${origin}/verify/payslip/${payslip.reference}`,
  };

  return { userId: payslip.userId, templateUrl: settings.payslip_template_url || null, commonData };
}

export async function renderPayslipDocument(payslipId: string, origin: string): Promise<NextResponse> {
  const data = await getPayslipDocumentData(payslipId, origin);
  if (!data) {
    return NextResponse.json({ error: "Payslip not found." }, { status: 404 });
  }
  const { templateUrl, commonData } = data;
  const reference = commonData.reference;

  if (templateUrl) {
    const storedName = path.basename(templateUrl);
    const templateBytes = await getObject(uploadKey("payslip-templates", storedName));
    if (templateBytes) {
      try {
        const filled = fillPayslipTemplate(templateBytes, buildPayslipTemplateData(commonData));
        return new NextResponse(new Uint8Array(filled), {
          status: 200,
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "Content-Disposition": `attachment; filename="Payslip-${reference}.docx"`,
            "Cache-Control": "private, no-store",
          },
        });
      } catch (error) {
        console.error("Payslip template fill failed:", error instanceof PayslipTemplateError ? error.message : error);
      }
    }
  }

  const pdfBytes = await generatePayslipPdf(commonData);
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${reference}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
