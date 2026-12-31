import type { DayPart } from "@prisma/client";
import { startOfUtcDay, toDateKey } from "@/lib/dateTime";

export interface ClosedDates {
  has(dateKey: string): boolean;
}

export function isWorkingDay(date: Date, closedDates?: ClosedDates): boolean {
  if (date.getUTCDay() === 0) return false;
  return !closedDates?.has(toDateKey(date));
}

export function workingDaysBetween(
  from: Date,
  to: Date,
  dayPart: DayPart = "FULL",
  closedDates?: ClosedDates,
): number {
  let days = 0;
  const cursor = startOfUtcDay(from);
  const end = startOfUtcDay(to).getTime();

  while (cursor.getTime() <= end) {
    if (isWorkingDay(cursor, closedDates)) days++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  if (days === 1 && dayPart !== "FULL") return 0.5;
  return days;
}

export function coversSession(
  dayPart: DayPart,
  sessionStartMinutes: number,
): boolean {
  if (dayPart === "FULL") return true;
  const noon = 12 * 60;
  return dayPart === "AM"
    ? sessionStartMinutes < noon
    : sessionStartMinutes >= noon;
}

export interface LeaveCheck {
  ok: boolean;
  reason?: string;
}

export function hasEnoughLeave(
  balance: { entitled: number; used: number } | null,
  type: { isPaid: boolean; defaultDays: number; label: string } | null,
  days: number,
): LeaveCheck {
  if (!type) return { ok: true };
  if (!type.isPaid || type.defaultDays === 0) return { ok: true };
  if (!balance) {
    return {
      ok: false,
      reason: `No ${type.label} balance has been set up for this year.`,
    };
  }

  const remaining = balance.entitled - balance.used;
  if (days > remaining) {
    return {
      ok: false,
      reason: `Only ${remaining} day${remaining === 1 ? "" : "s"} of ${type.label} left, and this needs ${days}.`,
    };
  }
  return { ok: true };
}

export function daysWaiting(createdAt: Date, now: Date = new Date()): number {
  return Math.max(
    0,
    Math.floor((now.getTime() - createdAt.getTime()) / (24 * 60 * 60 * 1000)),
  );
}

const NUDGE_AFTER_DAYS = 3;

export function needsAttention(createdAt: Date, now: Date = new Date()): boolean {
  return daysWaiting(createdAt, now) >= NUDGE_AFTER_DAYS;
}

export function isStale(dateFrom: Date, today: Date): boolean {
  return dateFrom.getTime() < today.getTime();
}
