import type { ApprovalKind, Prisma, RequestStatus } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { addDays, startOfToday, startOfWeek } from "@/lib/dateTime";
import {
  enrolmentMoves,
  monthCode,
  outstandingMoves,
  overdueMoves,
  recentMonthCodes,
  requestMomentum,
  startOfMonth,
  weeklyMomentum,
} from "@/lib/insights";

const LOOKBACK_DAYS_BEFORE_THIS_WEEK = 8;

export function momentumWindowStart(weekStart = startOfWeek()): Date {
  return addDays(weekStart, -LOOKBACK_DAYS_BEFORE_THIS_WEEK);
}

export async function getRequestMomentum(requestKind: ApprovalKind) {
  const weekStart = startOfWeek();
  const since = momentumWindowStart(weekStart);
  const rows = await prisma.approvalRequest.findMany({
    where: { requestKind, OR: [{ submittedAt: { gte: since } }, { reviewedAt: { gte: since } }] },
    select: { status: true, submittedAt: true, reviewedAt: true },
  });
  return requestMomentum(
    rows.map((row) => ({ status: row.status, createdAt: row.submittedAt, reviewedAt: row.reviewedAt })),
    weekStart,
  );
}

export async function countRequestsByStatus(requestKind: ApprovalKind): Promise<Record<RequestStatus, number>> {
  const groups = await prisma.approvalRequest.groupBy({
    by: ["status"],
    where: { requestKind },
    _count: { _all: true },
  });
  const countOf = (status: RequestStatus) => groups.find((row) => row.status === status)?._count._all ?? 0;
  return { PENDING: countOf("PENDING"), APPROVED: countOf("APPROVED"), REJECTED: countOf("REJECTED") };
}

export async function getEnrolmentMomentum(courseOffering: Prisma.CourseOfferingWhereInput) {
  const weekStart = startOfWeek();
  const since = momentumWindowStart(weekStart);
  const rows = await prisma.enrolment.findMany({
    where: {
      courseOffering: { deletedAt: null, ...courseOffering },
      OR: [{ enrolledAt: { gte: since } }, { droppedAt: { gte: since } }],
    },
    select: { enrolledAt: true, droppedAt: true },
  });
  return weeklyMomentum(enrolmentMoves(rows), weekStart);
}

export const PAID_TREND_MONTHS = 6;

export async function getPaidInvoiceTrend() {
  const today = startOfToday();
  const weekStart = startOfWeek();
  const since = addDays(startOfMonth(today, 1 - PAID_TREND_MONTHS), -1);
  const paid = await prisma.invoice.findMany({
    where: { deletedAt: null, status: "PAID", paidAt: { gte: since } },
    select: { total: true, paidAt: true },
  });
  const moves = paid.map((invoice) => ({ at: invoice.paidAt, by: Number(invoice.total) }));
  const totalIn = (code: string) =>
    moves
      .filter((move) => move.at && monthCode(startOfToday(move.at)) === code)
      .reduce((sum, move) => sum + move.by, 0);
  return {
    momentum: weeklyMomentum(moves, weekStart),
    byMonth: recentMonthCodes(today, PAID_TREND_MONTHS).map(totalIn),
  };
}

export const PAYROLL_TREND_MONTHS = 6;

export async function getPaidPayrollTrend(period: string) {
  const [year, month] = period.split("-").map(Number);
  const codes = recentMonthCodes(new Date(Date.UTC(year, month - 1, 1)), PAYROLL_TREND_MONTHS);
  const totals = await prisma.payslip.groupBy({
    by: ["periodId"],
    where: { status: "PAID", period: { code: { in: codes } } },
    _sum: { netPay: true },
  });
  const periods = await prisma.period.findMany({
    where: { id: { in: totals.map((row) => row.periodId) } },
    select: { id: true, code: true },
  });
  const codeOf = new Map(periods.map((row) => [row.id, row.code]));
  const byCode = new Map(totals.map((row) => [codeOf.get(row.periodId), Number(row._sum.netPay ?? 0)]));
  return codes.map((code) => byCode.get(code) ?? 0);
}

export async function getFeeMomentum() {
  const today = startOfToday();
  const weekStart = startOfWeek();
  const since = momentumWindowStart(weekStart);
  const rows = await prisma.invoice.findMany({
    where: {
      deletedAt: null,
      status: { not: "CANCELLED" },
      OR: [{ issuedOn: { gte: since } }, { dueDate: { gte: since, lt: today } }, { paidAt: { gte: since } }],
    },
    select: { total: true, issuedOn: true, dueDate: true, paidAt: true },
  });
  const invoices = rows.map((row) => ({ ...row, total: Number(row.total) }));
  return {
    outstanding: weeklyMomentum(outstandingMoves(invoices), weekStart),
    overdue: weeklyMomentum(overdueMoves(invoices, today), weekStart),
  };
}
