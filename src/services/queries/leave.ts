import { prisma } from "@/models/db/prisma";
import { startOfToday } from "./common";

export async function getLeaveBalances(userId: string) {
  const year = startOfToday().getUTCFullYear();

  const [types, balances] = await Promise.all([
    prisma.leaveType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.leaveBalance.findMany({
      where: { userId, year },
      select: { leaveTypeId: true, entitled: true, used: true },
    }),
  ]);

  const byType = new Map(balances.map((row) => [row.leaveTypeId, row]));

  return types.map((type) => {
    const balance = byType.get(type.id);
    const entitled = balance ? Number(balance.entitled) : Number(type.defaultDays);
    const used = balance ? Number(balance.used) : 0;
    const tracked = entitled > 0;

    return {
      id: type.id,
      code: type.code,
      label: type.label,
      isPaid: type.isPaid,
      tracked,
      entitled,
      used,
      remaining: tracked ? Math.max(0, entitled - used) : null,
    };
  });
}

export type LeaveBalanceRow = Awaited<
  ReturnType<typeof getLeaveBalances>
>[number];

export function leaveTypeOptions(rows: LeaveBalanceRow[]) {
  return rows.map((row) => ({
    value: row.id,
    label: row.tracked
      ? `${row.label} — ${row.remaining} of ${row.entitled} days left`
      : `${row.label} — unpaid, no limit`,
    disabled: row.tracked && row.remaining !== null && row.remaining <= 0,
  }));
}
