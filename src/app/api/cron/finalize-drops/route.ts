import { prisma } from "@/models/db/prisma";
import { createBranchedCronRoute } from "@/lib/tenancy/cronRoute";
import { bestEffort } from "@/services/notifications/emit";
import { dropFinalised, studentLeftClass } from "@/services/notifications/alerts";
import { syncClassGroupMembership } from "@/services/messaging/classGroups";

const handler = createBranchedCronRoute({
  name: "finalize-drops",
  changed: (result) => result.dropped > 0 || result.markedOverdue > 0,
  work: async () => {
    const now = new Date();

    const due = await prisma.enrolment.findMany({
      where: { status: "ACTIVE", pendingDropAt: { lte: now } },
      select: {
        id: true,
        studentId: true,
        courseOfferingId: true,
        student: { select: { user: { select: { name: true } } } },
        courseOffering: {
          select: {
            subject: { select: { name: true } },
            tutor: { select: { userId: true } },
          },
        },
      },
    });

    if (due.length > 0) {
      await prisma.enrolment.updateMany({
        where: { id: { in: due.map((row) => row.id) } },
        data: { status: "DROPPED", droppedAt: now, pendingDropAt: null },
      });

      for (const courseOfferingId of new Set(due.map((row) => row.courseOfferingId))) {
        await syncClassGroupMembership(courseOfferingId);
      }

      await bestEffort(async () => {
        for (const row of due) {
          const subject = row.courseOffering.subject.name;
          await dropFinalised(row.studentId, { subject, enrolmentId: row.id });
          await studentLeftClass(row.courseOffering.tutor.userId, {
            studentName: row.student.user.name,
            subject,
            enrolmentId: row.id,
          });
        }
      });
    }

    const overdue = await prisma.invoice.updateMany({
      where: { status: "UNPAID", dueDate: { lt: now } },
      data: { status: "OVERDUE" },
    });

    return { dropped: due.length, markedOverdue: overdue.count };
  },
});

export const GET = handler;
export const POST = handler;
