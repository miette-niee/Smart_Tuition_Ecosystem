import { prisma } from "@/models/db/prisma";
import { startOfToday, startOfUtcDay, toDateKey } from "@/lib/dateTime";

export async function loadClosedDates(
  from: Date,
  to: Date,
): Promise<ReadonlySet<string>> {
  const holidays = await prisma.holiday.findMany({
    where: { date: { gte: startOfUtcDay(from), lte: startOfUtcDay(to) } },
    select: { date: true },
  });
  return new Set(holidays.map((holiday) => toDateKey(holiday.date)));
}

export async function listUpcomingClosedDates(
  from: Date = startOfToday(),
): Promise<string[]> {
  const holidays = await prisma.holiday.findMany({
    where: { date: { gte: startOfUtcDay(from) } },
    select: { date: true },
    orderBy: { date: "asc" },
  });
  return holidays.map((holiday) => toDateKey(holiday.date));
}

export async function closureReason(date: Date): Promise<string | null> {
  if (date.getUTCDay() === 0) return "closed on Sundays";

  const holiday = await prisma.holiday.findUnique({
    where: { date: startOfUtcDay(date) },
    select: { label: true },
  });
  return holiday ? `closed for ${holiday.label}` : null;
}
