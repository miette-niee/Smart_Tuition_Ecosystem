import type { RequestStatus } from "@prisma/client";
import { startOfToday } from "@/lib/dateTime";
import { daysUntil, ratePercent } from "@/lib/insights";
import { formatNumber } from "@/lib/format";

export function plural(count: number, noun: string, pluralNoun = `${noun}s`): string {
  return `${formatNumber(count)} ${count === 1 ? noun : pluralNoun}`;
}

export function shareOf(part: number, whole: number, what: string): string {
  const rate = ratePercent(part, whole);
  return rate === null ? `No ${what} yet` : `${rate}% of ${what}`;
}

export function waitingSince(oldest: Date | null, today = startOfToday()): string {
  if (!oldest) return "Nothing waiting";
  const days = daysUntil(today, startOfToday(oldest));
  if (days <= 0) return "Oldest arrived today";
  return `Oldest waiting ${plural(days, "day")}`;
}

export function oldestDate(dates: Date[]): Date | null {
  if (dates.length === 0) return null;
  return new Date(Math.min(...dates.map((date) => date.getTime())));
}

export function requestInsight(
  status: RequestStatus,
  counts: Record<RequestStatus, number>,
  oldestPendingAt: Date | null,
): string {
  if (status === "PENDING") return waitingSince(oldestPendingAt);
  const decided = counts.APPROVED + counts.REJECTED;
  return shareOf(counts[status], decided, "decisions");
}

export function hoursLabel(minutes: number): string {
  return plural(Math.round((minutes / 60) * 10) / 10, "hour");
}
