import { prisma } from "@/models/db/prisma";
import { minutesNowAtCenter, startOfToday } from "@/services/queries/common";
import { createBranchedCronRoute } from "@/lib/tenancy/cronRoute";

const handler = createBranchedCronRoute({
  name: "mark-absent",
  changed: (result) => result.markedAbsent > 0,
  work: async () => {
    const today = startOfToday();
    const nowMinutes = minutesNowAtCenter();

    const sessions = await prisma.classSession.findMany({
      where: { date: today, endTime: { lte: nowMinutes }, status: "SCHEDULED" },
      include: {
        courseOffering: {
          select: { enrolments: { where: { status: "ACTIVE" }, select: { studentId: true } } },
        },
        attendance: { select: { studentId: true } },
      },
    });

    let markedCount = 0;
    for (const session of sessions) {
      const alreadyMarked = new Set(session.attendance.map((row) => row.studentId));
      const missing = session.courseOffering.enrolments.filter(
        (enrolment) => !alreadyMarked.has(enrolment.studentId),
      );

      if (missing.length > 0) {
        await prisma.attendance.createMany({
          data: missing.map((enrolment) => ({
            classSessionId: session.id,
            studentId: enrolment.studentId,
            status: "ABSENT" as const,
            note: "Auto-marked absent — no attendance recorded before class ended.",
          })),
        });
        markedCount += missing.length;
      }

      await prisma.classSession.update({
        where: { id: session.id },
        data: { status: "COMPLETED" },
      });
    }

    return { sessionsClosed: sessions.length, markedAbsent: markedCount };
  },
});

export const GET = handler;
export const POST = handler;
