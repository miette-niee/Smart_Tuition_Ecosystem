import { prisma } from "@/models/db/prisma";
import { addDays, startOfToday } from "@/lib/dateTime";
import { formatDate, formatMoney } from "@/lib/format";
import { getChronicLateThreshold, getLateFeePerDay } from "@/services/queries/settings";
import { familyChronicallyLate, feeDueSoon, lateFeeStarted } from "../alerts";

export async function sweepFees(): Promise<number> {
  const today = startOfToday();
  let sent = 0;

  const dueSoon = await prisma.invoice.findMany({
    where: {
      deletedAt: null,
      status: { in: ["UNPAID", "PARTIAL"] },
      dueDate: { gte: today, lt: addDays(today, 4) },
    },
    select: { id: true, studentId: true, total: true, dueDate: true },
  });
  for (const invoice of dueSoon) {
    await feeDueSoon(invoice.studentId, {
      amount: formatMoney(invoice.total),
      due: formatDate(invoice.dueDate),
      invoiceId: invoice.id,
    });
    sent += 1;
  }

  const perDay = await getLateFeePerDay();
  if (perDay > 0) {
    const overdue = await prisma.invoice.findMany({
      where: { deletedAt: null, status: "OVERDUE" },
      select: { id: true, studentId: true },
    });
    for (const invoice of overdue) {
      await lateFeeStarted(invoice.studentId, {
        perDay: formatMoney(perDay),
        invoiceId: invoice.id,
      });
      sent += 1;
    }
  }

  const threshold = await getChronicLateThreshold();
  if (threshold > 0) {
    const grouped = await prisma.invoice.groupBy({
      by: ["studentId"],
      where: { deletedAt: null, status: { in: ["OVERDUE", "PARTIAL"] } },
      _count: { _all: true },
    });
    const chronic = grouped.filter((row) => row._count._all >= threshold);
    if (chronic.length > 0) {
      const students = await prisma.studentProfile.findMany({
        where: { id: { in: chronic.map((row) => row.studentId) } },
        select: { id: true, user: { select: { name: true } } },
      });
      const nameById = new Map(students.map((student) => [student.id, student.user.name]));
      for (const row of chronic) {
        await familyChronicallyLate({
          studentName: nameById.get(row.studentId) ?? "A family",
          lateCount: row._count._all,
          studentId: row.studentId,
        });
        sent += 1;
      }
    }
  }

  return sent;
}
