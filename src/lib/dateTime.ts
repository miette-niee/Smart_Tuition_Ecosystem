export const CENTER_TIME_ZONE = "Asia/Kuala_Lumpur";

export function startOfToday(now: Date = new Date()): Date {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: CENTER_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .split("-")
    .map(Number);

  return new Date(Date.UTC(year, month - 1, day));
}

export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export function toDateKey(date: Date): string {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

export function dayKey(): string {
  return toDateKey(startOfToday());
}

export function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function minutesNowAtCenter(now: Date = new Date()): number {
  const [hour, minute] = new Intl.DateTimeFormat("en-GB", {
    timeZone: CENTER_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(now)
    .split(":")
    .map(Number);

  return hour * 60 + minute;
}

export const REARRANGE_LOCK_MINUTES = 60;

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function startOfWeek(offsetWeeks = 0): Date {
  const today = startOfToday();
  return addDays(today, -today.getUTCDay() + offsetWeeks * 7);
}
