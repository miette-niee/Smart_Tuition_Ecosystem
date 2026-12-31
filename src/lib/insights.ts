import type { AttendanceStatus, RequestStatus } from "@prisma/client";
import { addDays, startOfToday } from "@/lib/dateTime";
import { isLateSubmission } from "@/lib/format";

export interface Tally {
  hits: number;
  total: number;
}

export function ratePercent(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part / whole) * 100);
}

export function tallyRate(tally: Tally | undefined): number | null {
  return tally ? ratePercent(tally.hits, tally.total) : null;
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function counted(status: AttendanceStatus): boolean {
  return status === "PRESENT" || status === "LATE";
}

export function tallyBy<T>(rows: T[], keyOf: (row: T) => string, isHit: (row: T) => boolean): Map<string, Tally> {
  const tallies = new Map<string, Tally>();
  for (const row of rows) {
    const key = keyOf(row);
    const tally = tallies.get(key) ?? { hits: 0, total: 0 };
    tally.total++;
    if (isHit(row)) tally.hits++;
    tallies.set(key, tally);
  }
  return tallies;
}

export function averageOf(values: number[]): number | null {
  return values.length === 0 ? null : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function scorePercent(score: number, maxScore: number): number {
  return maxScore <= 0 ? 0 : Math.round((score / maxScore) * 100);
}

export function monthCode(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function startOfMonth(date: Date, offsetMonths = 0): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offsetMonths, 1));
}

export function recentMonthCodes(today: Date, count: number): string[] {
  return Array.from({ length: count }, (_, index) => monthCode(startOfMonth(today, index - count + 1)));
}

export function weekStarts(firstWeekStart: Date, count: number): Date[] {
  return Array.from({ length: count }, (_, index) => addDays(firstWeekStart, index * 7));
}

export function weekIndexOf(date: Date, firstWeekStart: Date): number {
  return Math.floor((date.getTime() - firstWeekStart.getTime()) / (7 * 86_400_000));
}

export function daysUntil(date: Date, today: Date): number {
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

export type ExpiryTone = "success" | "warning" | "error";

export function expiryTone(daysLeft: number | null): ExpiryTone {
  if (daysLeft === null) return "warning";
  if (daysLeft < 0) return "error";
  if (daysLeft <= 30) return "warning";
  return "success";
}

export function expiryLabel(daysLeft: number | null): string {
  if (daysLeft === null) return "Not on record";
  if (daysLeft < 0) return `Expired ${-daysLeft} day${daysLeft === -1 ? "" : "s"} ago`;
  if (daysLeft === 0) return "Expires today";
  return `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
}

export type HomeworkOutcome = "onTime" | "late" | "missed";

export function homeworkOutcome(dueDate: Date, submittedAt: Date | null): HomeworkOutcome {
  if (!submittedAt) return "missed";
  return isLateSubmission(submittedAt, dueDate) ? "late" : "onTime";
}

export function recentChange(newestFirst: number[], window = 3): number | null {
  const size = Math.min(window, Math.floor(newestFirst.length / 2));
  if (size === 0) return null;
  return averageOf(newestFirst.slice(0, size))! - averageOf(newestFirst.slice(size, size * 2))!;
}

export function compactMoney(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  const value = Math.abs(amount);
  if (value >= 1_000_000) return `${sign}RM ${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
  if (value >= 1_000) return `${sign}RM ${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${sign}RM ${Math.round(value)}`;
}

export type RunStatus = "PENDING" | "PICKUP" | "DROP" | "NO_SHOW";

export function runStatus(logs: { type: Exclude<RunStatus, "PENDING">; timestamp: Date }[]): RunStatus {
  if (logs.length === 0) return "PENDING";
  return logs.reduce((latest, log) => (log.timestamp > latest.timestamp ? log : latest)).type;
}

export interface Total {
  label: string;
  value: number;
}

export function topTotals<T>(rows: T[], labelOf: (row: T) => string, valueOf: (row: T) => number, limit: number): Total[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(labelOf(row), (totals.get(labelOf(row)) ?? 0) + valueOf(row));
  return [...totals.entries()]
    .map(([label, value]) => ({ label, value }))
    .filter((total) => total.value > 0)
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
    .slice(0, limit);
}

export const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function weekdayRates<T>(rows: T[], dateOf: (row: T) => Date, isHit: (row: T) => boolean) {
  const tallies = tallyBy(rows, (row) => String(dateOf(row).getUTCDay()), isHit);
  return [1, 2, 3, 4, 5, 6, 0].flatMap((day) => {
    const tally = tallies.get(String(day));
    return tally ? [{ label: WEEKDAY_LABELS[day], rate: tallyRate(tally), marked: tally.total }] : [];
  });
}

export const SCORE_BANDS = [
  { label: "<50", min: 0 },
  { label: "50–64", min: 50 },
  { label: "65–74", min: 65 },
  { label: "75–84", min: 75 },
  { label: "85+", min: 85 },
] as const;

export function scoreBandCounts(percents: number[]) {
  return SCORE_BANDS.map((band, index) => {
    const ceiling = SCORE_BANDS[index + 1]?.min ?? Infinity;
    return {
      label: band.label,
      min: band.min,
      count: percents.filter((percent) => percent >= band.min && percent < ceiling).length,
    };
  });
}

export interface Momentum {
  current: number;
  previous: number;
}

export interface Move {
  at: Date | null;
  by: number;
}

export function momentumOf(moves: Move[], currentStart: Date, previousStart: Date): Momentum {
  const momentum: Momentum = { current: 0, previous: 0 };
  for (const move of moves) {
    if (!move.at) continue;
    const day = startOfToday(move.at);
    if (day >= currentStart) momentum.current += move.by;
    else if (day >= previousStart) momentum.previous += move.by;
  }
  return momentum;
}

export function weeklyMomentum(moves: Move[], weekStart: Date): Momentum {
  return momentumOf(moves, weekStart, addDays(weekStart, -7));
}

export interface RequestTimeline {
  status: RequestStatus;
  createdAt: Date;
  reviewedAt: Date | null;
}

export type RequestMomentum = Record<RequestStatus, Momentum>;

export function requestMomentum(rows: RequestTimeline[], weekStart: Date): RequestMomentum {
  const decided = (status: RequestStatus) =>
    rows.filter((row) => row.status === status && row.reviewedAt !== null);
  const pendingMoves = [
    ...rows.map((row) => ({ at: row.createdAt, by: 1 })),
    ...rows
      .filter((row) => row.status !== "PENDING" && row.reviewedAt !== null)
      .map((row) => ({ at: row.reviewedAt, by: -1 })),
  ];
  const arrivals = (status: RequestStatus) => decided(status).map((row) => ({ at: row.reviewedAt, by: 1 }));
  return {
    PENDING: weeklyMomentum(pendingMoves, weekStart),
    APPROVED: weeklyMomentum(arrivals("APPROVED"), weekStart),
    REJECTED: weeklyMomentum(arrivals("REJECTED"), weekStart),
  };
}

export function enrolmentMoves(rows: { enrolledAt: Date; droppedAt: Date | null }[]): Move[] {
  return rows.flatMap((row) => [
    { at: row.enrolledAt, by: 1 },
    ...(row.droppedAt ? [{ at: row.droppedAt, by: -1 }] : []),
  ]);
}

export function pointChange(current: number | null, previous: number | null): number | null {
  return current === null || previous === null ? null : current - previous;
}

export function monthlyAttendanceRates(
  rows: { status: AttendanceStatus; date: Date }[],
  today: Date,
  months: number,
) {
  const tallies = tallyBy(rows, (row) => monthCode(row.date), (row) => counted(row.status));
  return recentMonthCodes(today, months).map((code) => ({
    code,
    rate: tallyRate(tallies.get(code)),
    marked: tallies.get(code)?.total ?? 0,
  }));
}

export interface InvoiceTimeline {
  total: number;
  issuedOn: Date;
  dueDate: Date;
  paidAt: Date | null;
}

export function outstandingMoves(invoices: InvoiceTimeline[]): Move[] {
  return invoices.flatMap((invoice) => [
    { at: invoice.issuedOn, by: invoice.total },
    { at: invoice.paidAt, by: -invoice.total },
  ]);
}

export function overdueMoves(invoices: InvoiceTimeline[], today: Date): Move[] {
  return invoices.flatMap((invoice) => {
    const paidLate = invoice.paidAt !== null && invoice.paidAt > invoice.dueDate;
    const fellOverdue = invoice.dueDate < today && (invoice.paidAt === null || paidLate);
    return [
      { at: fellOverdue ? invoice.dueDate : null, by: 1 },
      { at: paidLate ? invoice.paidAt : null, by: -1 },
    ];
  });
}
