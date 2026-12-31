import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { monthLabel } from "@/lib/format";

export interface PayslipTemplateData {
  tuition_centre_name: string;
  center_phone: string;
  center_email: string;
  center_address: string;
  staff_name: string;
  role_label: string;
  home_address: string;
  subject_taught: string;
  reference: string;
  period_label: string;
  period_range: string;
  issued_on: string;
  status: string;
  paid_on: string;
  days_attended: string;
  working_days: string;
  leave_taken: string;
  annual_leave_remaining: string;
  medical_leave_remaining: string;
  base_salary: string;
  allowance_amount: string;
  allowance_note: string;
  overtime_amount: string;
  overtime_note: string;
  claims_total: string;
  deduction_amount: string;
  deduction_note: string;
  employee_epf: string;
  employee_socso: string;
  employee_eis: string;
  gross_pay: string;
  net_pay: string;
  employer_epf: string;
  employer_socso: string;
  employer_eis: string;
  bank_name: string;
}

export class PayslipTemplateError extends Error {}

export function fillPayslipTemplate(templateBytes: Buffer, data: PayslipTemplateData): Buffer {
  let zip: PizZip;
  try {
    zip = new PizZip(templateBytes);
  } catch {
    throw new PayslipTemplateError("That file isn't a valid Word document.");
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
    throw new PayslipTemplateError(`The template has a placeholder problem: ${detail}`);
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
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export function buildPayslipTemplateData(input: {
  centerName: string;
  centerPhone: string | null;
  centerEmail: string | null;
  centerAddress: string | null;
  staffName: string;
  roleLabel: string;
  homeAddress: string;
  subjectsTaught: string;
  reference: string;
  period: string;
  periodRange: string;
  generatedOn: Date;
  status: string;
  paidAt: Date | null;
  daysAttended: number;
  workingDays: number;
  leaveDays: number;
  annualLeaveRemaining: number;
  medicalLeaveRemaining: number;
  baseSalary: number;
  allowance: number;
  allowanceNote: string | null;
  overtimeAmount: number;
  overtimeNote: string | null;
  claimsTotal: number;
  deduction: number;
  deductionNote: string | null;
  employeeEpf: number;
  employeeSocso: number;
  employeeEis: number;
  netPay: number;
  employerEpf: number;
  employerSocso: number;
  employerEis: number;
  bankName: string | null;
}): PayslipTemplateData {
  return {
    tuition_centre_name: input.centerName,
    center_phone: input.centerPhone ?? "",
    center_email: input.centerEmail ?? "",
    center_address: input.centerAddress ?? "",
    staff_name: input.staffName,
    role_label: input.roleLabel,
    home_address: input.homeAddress,
    subject_taught: input.subjectsTaught,
    reference: input.reference,
    period_label: monthLabel(input.period),
    period_range: input.periodRange,
    issued_on: formatDateLong(input.generatedOn),
    status: humaniseStatus(input.status),
    paid_on: input.paidAt ? formatDateLong(input.paidAt) : "",
    days_attended: String(input.daysAttended),
    working_days: String(input.workingDays),
    leave_taken: `${input.leaveDays} day${input.leaveDays === 1 ? "" : "s"}`,
    annual_leave_remaining: `${input.annualLeaveRemaining} day${input.annualLeaveRemaining === 1 ? "" : "s"}`,
    medical_leave_remaining: `${input.medicalLeaveRemaining} day${input.medicalLeaveRemaining === 1 ? "" : "s"}`,
    base_salary: formatAmount(input.baseSalary),
    allowance_amount: formatAmount(input.allowance),
    allowance_note: input.allowanceNote ?? "",
    overtime_amount: formatAmount(input.overtimeAmount),
    overtime_note: input.overtimeNote ?? "",
    claims_total: formatAmount(input.claimsTotal),
    deduction_amount: formatAmount(input.deduction),
    deduction_note: input.deductionNote ?? "",
    employee_epf: formatAmount(input.employeeEpf),
    employee_socso: formatAmount(input.employeeSocso),
    employee_eis: formatAmount(input.employeeEis),
    gross_pay: formatAmount(input.baseSalary + input.allowance + input.overtimeAmount + input.claimsTotal),
    net_pay: formatAmount(input.netPay),
    employer_epf: formatAmount(input.employerEpf),
    employer_socso: formatAmount(input.employerSocso),
    employer_eis: formatAmount(input.employerEis),
    bank_name: input.bankName ?? "",
  };
}
