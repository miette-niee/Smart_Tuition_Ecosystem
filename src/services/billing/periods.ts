import { MONTHS } from "@/lib/format";
import { monthCode } from "@/lib/insights";

export function billingMonthOptions(now: Date = new Date()) {
  const year = now.getUTCFullYear();
  return MONTHS.map((name, index) => ({
    value: `${year}-${String(index + 1).padStart(2, "0")}`,
    label: name,
  }));
}

export function creatableBillingPeriods(now: Date = new Date()) {
  return [2, 1, 0].map((monthsAgo) => {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1),
    );
    return {
      value: monthCode(date),
      label: MONTHS[date.getUTCMonth()],
    };
  });
}

export function nextBillingPeriod(now: Date = new Date()): string {
  return monthCode(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)));
}

export function isSameUtcDay(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

export function defaultDueDateForPeriod(period: string): string {
  const [year, month] = period.split("-").map(Number);
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(30, lastDayOfMonth);
  return `${period}-${String(day).padStart(2, "0")}`;
}

export function startOfNextBillingPeriod(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}
