import { Role, UserStatus, PayrollComponentKind, type PayslipStatus } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { computeStatutoryContributions } from "@/services/payroll/statutory";
import { computeOvertimePay, getOvertimeRateSettings, overtimeMinutesForDay } from "@/services/payroll/overtime";
import { formatDateLong } from "@/lib/format";
import { startOfToday } from "./common";

function safeNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export const WORKING_DAYS_PER_MONTH = 26;

const PAYROLL_COMPONENT_DEFS = [
  { code: "BASE_SALARY", label: "Base Salary", kind: PayrollComponentKind.EARNING, isEmployerContribution: false },
  { code: "ALLOWANCE", label: "Allowance", kind: PayrollComponentKind.EARNING, isEmployerContribution: false },
  { code: "OVERTIME", label: "Overtime", kind: PayrollComponentKind.EARNING, isEmployerContribution: false },
  {
    code: "CLAIMS_REIMBURSEMENT",
    label: "Expense Claims",
    kind: PayrollComponentKind.REIMBURSEMENT,
    isEmployerContribution: false,
  },
  {
    code: "UNPAID_LEAVE_DEDUCTION",
    label: "Unpaid Leave Deduction",
    kind: PayrollComponentKind.DEDUCTION,
    isEmployerContribution: false,
  },
  {
    code: "EMPLOYEE_EPF",
    label: "Employee EPF",
    kind: PayrollComponentKind.STATUTORY,
    isEmployerContribution: false,
  },
  {
    code: "EMPLOYER_EPF",
    label: "Employer EPF",
    kind: PayrollComponentKind.STATUTORY,
    isEmployerContribution: true,
  },
  {
    code: "EMPLOYEE_SOCSO",
    label: "Employee SOCSO",
    kind: PayrollComponentKind.STATUTORY,
    isEmployerContribution: false,
  },
  {
    code: "EMPLOYER_SOCSO",
    label: "Employer SOCSO",
    kind: PayrollComponentKind.STATUTORY,
    isEmployerContribution: true,
  },
  {
    code: "EMPLOYEE_EIS",
    label: "Employee EIS",
    kind: PayrollComponentKind.STATUTORY,
    isEmployerContribution: false,
  },
  {
    code: "EMPLOYER_EIS",
    label: "Employer EIS",
    kind: PayrollComponentKind.STATUTORY,
    isEmployerContribution: true,
  },
] as const;

export type PayrollComponentCode = (typeof PAYROLL_COMPONENT_DEFS)[number]["code"];

export async function resolvePayrollComponentIds(): Promise<Record<PayrollComponentCode, string>> {
  const entries = await Promise.all(
    PAYROLL_COMPONENT_DEFS.map(async (def) => {
      const component = await prisma.payrollComponent.upsert({
        where: { code: def.code },
        update: {},
        create: {
          code: def.code,
          label: def.label,
          kind: def.kind,
          isEmployerContribution: def.isEmployerContribution,
        },
        select: { id: true },
      });
      return [def.code, component.id] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<PayrollComponentCode, string>;
}

export interface PayslipLineInput {
  code: PayrollComponentCode;
  amount: number;
  note?: string | null;
}

export function buildPayslipLineInputs(row: {
  baseSalary: number;
  allowance: number;
  allowanceNote: string | null;
  overtimeAmount: number;
  overtimeNote: string | null;
  claimsTotal: number;
  deduction: number;
  employeeEpf: number;
  employerEpf: number;
  employeeSocso: number;
  employerSocso: number;
  employeeEis: number;
  employerEis: number;
}): PayslipLineInput[] {
  return [
    { code: "BASE_SALARY", amount: row.baseSalary },
    { code: "ALLOWANCE", amount: row.allowance, note: row.allowanceNote },
    { code: "OVERTIME", amount: row.overtimeAmount, note: row.overtimeNote },
    { code: "CLAIMS_REIMBURSEMENT", amount: row.claimsTotal },
    { code: "UNPAID_LEAVE_DEDUCTION", amount: row.deduction },
    { code: "EMPLOYEE_EPF", amount: row.employeeEpf },
    { code: "EMPLOYER_EPF", amount: row.employerEpf },
    { code: "EMPLOYEE_SOCSO", amount: row.employeeSocso },
    { code: "EMPLOYER_SOCSO", amount: row.employerSocso },
    { code: "EMPLOYEE_EIS", amount: row.employeeEis },
    { code: "EMPLOYER_EIS", amount: row.employerEis },
  ];
}

export function computeGrossAndEmployerCost(row: {
  baseSalary: number;
  allowance: number;
  overtimeAmount: number;
  claimsTotal: number;
  deduction: number;
  employerEpf: number;
  employerSocso: number;
  employerEis: number;
}): { grossPay: number; employerCost: number } {
  const grossPay =
    Math.round((row.baseSalary + row.allowance + row.overtimeAmount + row.claimsTotal - row.deduction) * 100) / 100;
  const employerCost =
    Math.round((grossPay + row.employerEpf + row.employerSocso + row.employerEis) * 100) / 100;
  return { grossPay, employerCost };
}

export function readPayslipLines(
  lines: { amount: unknown; note: string | null; component: { code: string } }[],
): {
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
} {
  const byCode = new Map(lines.map((line) => [line.component.code, line]));
  const amount = (code: string) => safeNumber(byCode.get(code)?.amount);
  return {
    baseSalary: amount("BASE_SALARY"),
    allowance: amount("ALLOWANCE"),
    allowanceNote: byCode.get("ALLOWANCE")?.note ?? null,
    overtimeAmount: amount("OVERTIME"),
    overtimeNote: byCode.get("OVERTIME")?.note ?? null,
    claimsTotal: amount("CLAIMS_REIMBURSEMENT"),
    deduction: amount("UNPAID_LEAVE_DEDUCTION"),
    deductionNote: byCode.get("UNPAID_LEAVE_DEDUCTION")?.note ?? null,
    employeeEpf: amount("EMPLOYEE_EPF"),
    employerEpf: amount("EMPLOYER_EPF"),
    employeeSocso: amount("EMPLOYEE_SOCSO"),
    employerSocso: amount("EMPLOYER_SOCSO"),
    employeeEis: amount("EMPLOYEE_EIS"),
    employerEis: amount("EMPLOYER_EIS"),
  };
}

async function sumUnpaidLeaveByUser(
  leaveTypeIds: string[],
  dateFrom: { gte: Date; lt?: Date },
): Promise<Map<string, number>> {
  if (leaveTypeIds.length === 0) return new Map();

  const taken = await prisma.leaveRequestDetail.groupBy({
    by: ["approvalRequestId"],
    where: {
      leaveTypeId: { in: leaveTypeIds },
      dateFrom,
      approvalRequest: { status: "APPROVED" },
    },
    _sum: { daysDeducted: true },
  });
  if (taken.length === 0) return new Map();

  const requesterById = new Map(
    (
      await prisma.approvalRequest.findMany({
        where: { id: { in: taken.map((row) => row.approvalRequestId) } },
        select: { id: true, requesterId: true },
      })
    ).map((row) => [row.id, row.requesterId]),
  );

  const byUser = new Map<string, number>();
  for (const row of taken) {
    const requesterId = requesterById.get(row.approvalRequestId);
    if (!requesterId) continue;
    byUser.set(requesterId, (byUser.get(requesterId) ?? 0) + Number(row._sum.daysDeducted ?? 0));
  }
  return byUser;
}

export async function getLeaveLedger() {
  const year = startOfToday().getUTCFullYear();

  const [staff, types, balances] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: { in: [Role.TUTOR, Role.DRIVER] },
        deletedAt: null,
        status: { not: UserStatus.PENDING },
      },
      select: {
        id: true,
        name: true,
        role: true,
        employmentProfile: { select: { monthlySalary: true } },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
    prisma.leaveType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.leaveBalance.findMany({
      where: { year },
      select: {
        userId: true,
        leaveTypeId: true,
        entitled: true,
        used: true,
      },
    }),
  ]);

  const unpaidTypeIds = types.filter((type) => !type.isPaid).map((type) => type.id);
  const unpaidByUser = await sumUnpaidLeaveByUser(unpaidTypeIds, {
    gte: new Date(Date.UTC(year, 0, 1)),
  });

  const balancesByUser = new Map<string, typeof balances>();
  for (const balance of balances) {
    const list = balancesByUser.get(balance.userId) ?? [];
    list.push(balance);
    balancesByUser.set(balance.userId, list);
  }

  const typeById = new Map(types.map((type) => [type.id, type]));

  return staff.map((person) => {
    const salary = Number(person.employmentProfile?.monthlySalary ?? 0);
    const unpaidDays = unpaidByUser.get(person.id) ?? 0;
    const dailyRate = salary / WORKING_DAYS_PER_MONTH;

    const lines = (balancesByUser.get(person.id) ?? [])
      .map((balance) => {
        const type = typeById.get(balance.leaveTypeId);
        const entitled = Number(balance.entitled);
        const used = Number(balance.used);
        return {
          typeId: balance.leaveTypeId,
          label: type?.label ?? "Retired type",
          sortOrder: type?.sortOrder ?? 99,
          entitled,
          used,
          remaining: Math.max(0, entitled - used),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);

    return {
      id: person.id,
      name: person.name,
      role: person.role,
      salary,
      unpaidDays,
      deduction: Math.round(unpaidDays * dailyRate * 100) / 100,
      lines,
      totalUsed: lines.reduce((sum, line) => sum + line.used, 0),
      totalRemaining: lines.reduce((sum, line) => sum + line.remaining, 0),
    };
  });
}

export async function getUnpaidLeaveByMonth() {
  const today = startOfToday();
  const year = today.getUTCFullYear();
  const details = await prisma.leaveRequestDetail.findMany({
    where: {
      leaveType: { isActive: true, isPaid: false },
      dateFrom: { gte: new Date(Date.UTC(year, 0, 1)) },
      approvalRequest: {
        status: "APPROVED",
        requester: { role: { in: [Role.TUTOR, Role.DRIVER] }, deletedAt: null, status: { not: UserStatus.PENDING } },
      },
    },
    select: {
      dateFrom: true,
      daysDeducted: true,
      approvalRequest: { select: { requester: { select: { employmentProfile: { select: { monthlySalary: true } } } } } },
    },
  });

  const months = Array.from({ length: today.getUTCMonth() + 1 }, () => ({ days: 0, deduction: 0 }));
  for (const detail of details) {
    const month = months[detail.dateFrom.getUTCMonth()];
    if (!month) continue;
    const days = Number(detail.daysDeducted ?? 0);
    const salary = Number(detail.approvalRequest.requester.employmentProfile?.monthlySalary ?? 0);
    month.days += days;
    month.deduction += Math.round(days * (salary / WORKING_DAYS_PER_MONTH) * 100) / 100;
  }
  return months;
}

export type LeaveLedgerRow = Awaited<ReturnType<typeof getLeaveLedger>>[number];

function periodRange(period: string): { start: Date; end: Date } {
  const [year, month] = period.split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

export function periodDateRangeLabel(period: string): string {
  const { start, end } = periodRange(period);
  const lastDay = new Date(end.getTime() - 1);
  return `${formatDateLong(start)} to ${formatDateLong(lastDay)}`;
}

function workingDaysInPeriod(period: string): number {
  const { start, end } = periodRange(period);
  let count = 0;
  for (let day = new Date(start); day < end; day.setUTCDate(day.getUTCDate() + 1)) {
    if (day.getUTCDay() !== 0) count++;
  }
  return count;
}

export async function getPayslipSummary(userId: string, period: string) {
  const { start, end } = periodRange(period);
  const [daysAttended, leaveAgg] = await Promise.all([
    prisma.staffAttendance.count({
      where: { userId, date: { gte: start, lt: end }, clockInAt: { not: null } },
    }),
    prisma.leaveRequestDetail.aggregate({
      where: {
        dateFrom: { gte: start, lt: end },
        approvalRequest: { requesterId: userId, status: "APPROVED" },
      },
      _sum: { daysDeducted: true },
    }),
  ]);
  return {
    daysAttended,
    workingDays: workingDaysInPeriod(period),
    leaveDays: Number(leaveAgg._sum.daysDeducted ?? 0),
  };
}

export async function getLeaveBalanceSummary(userId: string, year: number) {
  const balances = await prisma.leaveBalance.findMany({
    where: { userId, year, leaveType: { code: { in: ["ANNUAL", "MEDICAL"] } } },
    select: { entitled: true, used: true, leaveType: { select: { code: true } } },
  });
  const byCode = new Map(balances.map((row) => [row.leaveType.code, row]));

  const toSummary = (code: "ANNUAL" | "MEDICAL") => {
    const row = byCode.get(code);
    const entitled = Number(row?.entitled ?? 0);
    const used = Number(row?.used ?? 0);
    return { entitled, used, remaining: Math.max(0, entitled - used) };
  };

  return { annual: toSummary("ANNUAL"), medical: toSummary("MEDICAL") };
}

export async function getPayrollForPeriod(period: string) {
  const { start, end } = periodRange(period);

  const [staff, existing, unpaidTypes, claimTotals, attendance, overtimeRates] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: { in: [Role.TUTOR, Role.DRIVER, Role.ADMIN, Role.SYSTEM_ADMIN] },
        deletedAt: null,
        status: { not: UserStatus.PENDING },
      },
      select: {
        id: true,
        name: true,
        role: true,
        employmentProfile: { select: { monthlySalary: true, bankName: true } },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
    prisma.payslip.findMany({
      where: { period: { code: period } },
      include: { payslipLines: { include: { component: { select: { code: true } } } } },
    }),
    prisma.leaveType.findMany({ where: { isPaid: false }, select: { id: true } }),
    prisma.expenseClaimDetail.findMany({
      where: { appliedPeriod: { code: period }, approvalRequest: { status: "APPROVED" } },
      select: { amount: true, approvedAmount: true, approvalRequest: { select: { requesterId: true } } },
    }),
    prisma.staffAttendance.findMany({
      where: { date: { gte: start, lt: end } },
      select: { userId: true, clockOutAt: true },
    }),
    getOvertimeRateSettings(),
  ]);

  const claimsByUser = new Map<string, number>();
  for (const row of claimTotals) {
    const requesterId = row.approvalRequest.requesterId;
    const paid = safeNumber(row.approvedAmount ?? row.amount);
    claimsByUser.set(requesterId, (claimsByUser.get(requesterId) ?? 0) + paid);
  }
  const unpaidTypeIds = unpaidTypes.map((type) => type.id);
  const unpaidByUser = await sumUnpaidLeaveByUser(unpaidTypeIds, { gte: start, lt: end });
  const existingByUser = new Map(existing.map((row) => [row.userId, row]));

  const overtimeMinutesByUser = new Map<string, number>();
  for (const row of attendance) {
    const minutes = overtimeMinutesForDay(row.clockOutAt);
    if (minutes === 0) continue;
    overtimeMinutesByUser.set(row.userId, (overtimeMinutesByUser.get(row.userId) ?? 0) + minutes);
  }

  return staff.map((person) => {
    const baseSalary = Number(person.employmentProfile?.monthlySalary ?? 0);
    const bankName = person.employmentProfile?.bankName ?? null;
    const row = existingByUser.get(person.id);

    if (row?.generatedAt) {
      const figures = readPayslipLines(row.payslipLines);
      return {
        id: person.id,
        payslipId: row.id,
        name: person.name,
        role: person.role,
        bankName,
        ...figures,
        netPay: safeNumber(row.netPay),
        status: row.status,
        paidAt: row.paidAt,
        reference: row.reference,
        generatedAt: row.generatedAt,
      };
    }

    const unpaidDays = unpaidByUser.get(person.id) ?? 0;
    const dailyRate = baseSalary / WORKING_DAYS_PER_MONTH;
    const deduction = Math.round(unpaidDays * dailyRate * 100) / 100;
    const staged = row ? readPayslipLines(row.payslipLines) : null;
    const allowance = staged ? staged.allowance : 0;
    const allowanceNote = staged ? staged.allowanceNote : null;
    const claimsTotal = claimsByUser.get(person.id) ?? 0;
    const overtime = computeOvertimePay(overtimeMinutesByUser.get(person.id) ?? 0, baseSalary, overtimeRates);
    const overtimeAmount = overtime.amount;
    const overtimeNote =
      overtime.hours > 0 ? `${overtime.hours}h @ RM${overtime.rate.toFixed(2)}/h` : null;
    const statutory = computeStatutoryContributions({
      epfWage: baseSalary,
      socsoEisWage: baseSalary + allowance + overtimeAmount,
    });
    const netPay =
      Math.round(
        (baseSalary +
          allowance +
          overtimeAmount +
          claimsTotal -
          deduction -
          statutory.employeeEpf -
          statutory.employeeSocso -
          statutory.employeeEis) *
          100,
      ) / 100;

    return {
      id: person.id,
      payslipId: null as string | null,
      name: person.name,
      role: person.role,
      bankName,
      baseSalary,
      allowance,
      allowanceNote,
      overtimeAmount,
      overtimeNote,
      claimsTotal,
      deduction,
      ...statutory,
      netPay,
      status: row?.status ?? ("UNPAID" as PayslipStatus),
      paidAt: row?.paidAt ?? null,
      reference: null as string | null,
      generatedAt: null as Date | null,
    };
  });
}

export type PayrollRow = Awaited<ReturnType<typeof getPayrollForPeriod>>[number];

export async function getPayslipsForUser(userId: string) {
  const rows = await prisma.payslip.findMany({
    where: { userId, generatedAt: { not: null } },
    orderBy: { period: { code: "desc" } },
    include: {
      period: { select: { code: true } },
      payslipLines: { include: { component: { select: { code: true } } } },
    },
  });
  return rows.map((row) => {
    const figures = readPayslipLines(row.payslipLines);
    return {
      id: row.id,
      period: row.period.code,
      reference: row.reference!,
      ...figures,
      deductionNote: null as string | null,
      netPay: safeNumber(row.netPay),
      status: row.status,
      paidAt: row.paidAt,
      generatedAt: row.generatedAt!,
    };
  });
}

export async function getTutorSubjectsTaught(tutorProfileId: string | null | undefined): Promise<string> {
  if (!tutorProfileId) return "";
  const subjects = await prisma.tutorSubject.findMany({
    where: { tutorId: tutorProfileId },
    select: { subject: { select: { name: true } } },
    orderBy: { subject: { name: "asc" } },
  });
  return [...new Set(subjects.map((row) => row.subject.name))].join(", ");
}
