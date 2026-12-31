import { PeriodKind } from "@prisma/client";
import { prisma } from "@/models/db/prisma";

export async function findOrCreateMonthPeriod(code: string): Promise<string> {
  const existing = await prisma.period.findUnique({ where: { code }, select: { id: true } });
  if (existing) return existing.id;

  const [year, month] = code.split("-").map(Number);
  const startsOn = new Date(Date.UTC(year, month - 1, 1));
  const endsOn = new Date(Date.UTC(year, month, 1));
  const label = startsOn.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  try {
    const created = await prisma.period.create({
      data: { code, kind: PeriodKind.MONTH, label, startsOn, endsOn },
      select: { id: true },
    });
    return created.id;
  } catch {
    const raced = await prisma.period.findUnique({ where: { code }, select: { id: true } });
    if (raced) return raced.id;
    throw new Error(`Could not resolve or create period ${code}`);
  }
}

export function monthCodeRange(code: string): { start: Date; end: Date } {
  const [year, month] = code.split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

export function nextPeriodCode(code: string): string {
  const { end } = monthCodeRange(code);
  return `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, "0")}`;
}

function currentPeriodCode(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function resolveClaimApplicationPeriod(userId: string): Promise<string> {
  let code = currentPeriodCode();
  for (let i = 0; i < 12; i++) {
    const periodId = await findOrCreateMonthPeriod(code);
    const existing = await prisma.payslip.findUnique({
      where: { userId_periodId: { userId, periodId } },
      select: { generatedAt: true },
    });
    if (!existing?.generatedAt) return periodId;
    code = nextPeriodCode(code);
  }
  return findOrCreateMonthPeriod(code);
}
