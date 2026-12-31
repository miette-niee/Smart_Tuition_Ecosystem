import { prisma } from "@/models/db/prisma";
import { startOfToday } from "@/services/queries/common";
import { toSkipTake, type TableParams } from "@/services/queries/table";

export async function getTodayStaffAttendance(userId: string) {
  return prisma.staffAttendance.findUnique({
    where: { userId_date: { userId, date: startOfToday() } },
    select: { clockInAt: true, clockOutAt: true },
  });
}

export interface StaffAttendanceRow {
  id: string;
  userId: string;
  name: string;
  role: string;
  date: Date;
  clockInAt: Date | null;
  clockOutAt: Date | null;
}

export async function listStaffAttendance(
  params: TableParams,
): Promise<{ rows: StaffAttendanceRow[]; total: number }> {
  const role = params.filters.role;

  const where = {
    user: {
      ...(role ? { role: role as "ADMIN" | "TUTOR" | "DRIVER" } : {}),
      ...(params.q ? { name: { contains: params.q, mode: "insensitive" as const } } : {}),
    },
  };

  const [rows, total] = await Promise.all([
    prisma.staffAttendance.findMany({
      where,
      select: {
        id: true,
        userId: true,
        date: true,
        clockInAt: true,
        clockOutAt: true,
        user: { select: { name: true, role: true } },
      },
      orderBy: { date: "desc" },
      ...toSkipTake(params),
    }),
    prisma.staffAttendance.count({ where }),
  ]);

  return {
    rows: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      name: row.user.name,
      role: row.user.role,
      date: row.date,
      clockInAt: row.clockInAt,
      clockOutAt: row.clockOutAt,
    })),
    total,
  };
}
