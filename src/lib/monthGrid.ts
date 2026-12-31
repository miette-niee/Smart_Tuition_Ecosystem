import { addDays } from "@/lib/dateTime";

export const DAY_HEADS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function monthCells(anchor: Date): Date[] {
  const firstOfMonth = startOfMonth(anchor);
  const daysInMonth = new Date(
    Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const leading = firstOfMonth.getUTCDay();
  const weeks = Math.ceil((leading + daysInMonth) / 7);
  const gridStart = addDays(firstOfMonth, -leading);
  return Array.from({ length: weeks * 7 }, (_, index) => addDays(gridStart, index));
}

export function isSameMonth(day: Date, anchor: Date): boolean {
  return (
    day.getUTCMonth() === anchor.getUTCMonth() && day.getUTCFullYear() === anchor.getUTCFullYear()
  );
}

export function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function addMonths(date: Date, months: number): Date {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target;
}

export function fromDateKey(key: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const date = new Date(`${key}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}
