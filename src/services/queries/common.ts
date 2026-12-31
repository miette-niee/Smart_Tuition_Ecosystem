import { ApprovalKind, NotificationTone } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { listAnnouncementsFor } from "./announcements";
import type { Notification } from "@/components/layout/TopBar";
import type { SessionUser } from "@/middleware/auth/guards";
import { BANK_DETAILS_CHANGED } from "@/services/people/auditActions";
import { formatDate, formatDateTime, formatMoney, humanise, monthLabel } from "@/lib/format";
import { addDays, minutesNowAtCenter, startOfToday } from "@/lib/dateTime";

export {
  CENTER_TIME_ZONE,
  REARRANGE_LOCK_MINUTES,
  addDays,
  minutesNowAtCenter,
  startOfToday,
  startOfUtcDay,
  startOfWeek,
  toDateKey,
} from "@/lib/dateTime";

export async function listSubjects() {
  return prisma.subject.findMany({
    where: { deletedAt: null },
    include: { gradeLevel: true },
    orderBy: [{ gradeLevel: { sortOrder: "asc" } }, { name: "asc" }],
  });
}

export async function listGradeLevels() {
  return prisma.gradeLevel.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });
}

export async function listRooms() {
  return prisma.room.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function getRoomBookings(excludeOfferingId?: string) {
  const offerings = await prisma.courseOffering.findMany({
    where: {
      archivedAt: null,
      deletedAt: null,
      roomId: { not: null },
      id: excludeOfferingId ? { not: excludeOfferingId } : undefined,
    },
    select: {
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      room: { select: { name: true } },
      subject: { select: { name: true } },
      tutor: { select: { user: { select: { name: true } } } },
    },
  });
  return offerings.map((offering) => ({
    dayOfWeek: offering.dayOfWeek,
    startTime: offering.startTime,
    endTime: offering.endTime,
    room: offering.room?.name as string,
    subjectName: offering.subject.name,
    tutorName: offering.tutor.user.name,
  }));
}

export async function getSessionsOnDate(date: Date) {
  const sessions = await prisma.classSession.findMany({
    where: { date, status: { not: "CANCELLED" } },
    select: {
      id: true,
      startTime: true,
      endTime: true,
      room: { select: { name: true } },
      courseOffering: {
        select: {
          room: { select: { name: true } },
          subject: { select: { name: true } },
          tutor: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });
  return sessions.map((session) => ({
    id: session.id,
    startTime: session.startTime,
    endTime: session.endTime,
    room: session.room?.name ?? session.courseOffering.room?.name ?? null,
    subjectName: session.courseOffering.subject.name,
    tutorName: session.courseOffering.tutor.user.name,
  }));
}

const PENDING_APPROVAL_QUEUES = [
  {
    kind: ApprovalKind.LEAVE,
    noun: "MC application",
    detail: "Approving one marks overlapping classes as excused.",
    href: "/admin/mc",
  },
  {
    kind: ApprovalKind.SUBJECT_TEACHING,
    noun: "teaching request",
    detail: "Open the tutor's profile to approve or reject.",
    href: "/admin/users?role=TUTOR",
  },
  {
    kind: ApprovalKind.CLASS_CHANGE,
    noun: "class change request",
    detail: "Approving one moves the student's enrolment to the new slot.",
    href: "/admin/class-changes",
  },
  {
    kind: ApprovalKind.REPLACEMENT_CLASS,
    noun: "replacement class request",
    detail: "Approving one cancels the original session and books the new one.",
    href: "/admin/replacements",
  },
  {
    kind: ApprovalKind.SESSION_REPLACEMENT,
    noun: "reschedule request",
    detail: "A student asking to sit a class they missed in another session.",
    href: "/admin/session-replacements",
  },
  {
    kind: ApprovalKind.ROUTE_CHANGE,
    noun: "transport route change",
    detail: "Moving a student between van routes.",
    href: "/admin/transport",
  },
] as const;

const STORED_NOTIFICATION_LIMIT = 50;

const STORED_TONE: Record<NotificationTone, "neutral" | "warning" | "error"> = {
  NEUTRAL: "neutral",
  WARNING: "warning",
  ERROR: "error",
};

async function roleNotifications(user: SessionUser, today: Date): Promise<Notification[]> {
  const notifications: Notification[] = [];

  switch (user.role) {
    case "STUDENT": {
      const student = await prisma.studentProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!student) break;

      const [
        unpaid,
        invites,
        dueSoon,
        graded,
        recentlyMissed,
        closureCancellations,
      ] = await Promise.all([
        prisma.invoice.findMany({
          where: { studentId: student.id, status: { in: ["UNPAID", "OVERDUE"] } },
          include: { period: { select: { code: true } } },
        }),
        prisma.enrolment.findMany({
          where: { studentId: student.id, status: "INVITED" },
          include: { courseOffering: { include: { subject: true } } },
        }),
        prisma.homework.findMany({
          where: {
            dueDate: { gte: today, lte: addDays(today, 3) },
            courseOffering: {
              enrolments: { some: { studentId: student.id, status: "ACTIVE" } },
            },
            submissions: { none: { studentId: student.id, status: "SUBMITTED" } },
          },
          include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } },
        }),
        prisma.homeworkSubmission.findMany({
          where: {
            studentId: student.id,
            gradedAt: { gte: addDays(today, -7) },
          },
          include: {
            homework: {
              select: { title: true, courseOffering: { select: { subject: { select: { name: true } } } } },
            },
          },
          orderBy: { gradedAt: "desc" },
          take: 10,
        }),
        prisma.classSession.findMany({
          where: {
            date: { gte: addDays(today, -14), lte: today },
            status: "SCHEDULED",
            courseOffering: { enrolments: { some: { studentId: student.id, status: "ACTIVE" } } },
          },
          include: {
            courseOffering: { include: { subject: true } },
            attendance: { where: { studentId: student.id }, select: { status: true } },
            sessionReplacementDetailOriginalSessions: {
              where: { approvalRequest: { status: { in: ["PENDING", "APPROVED"] } } },
              select: { approvalRequestId: true },
            },
          },
        }),
        prisma.classSession.findMany({
          where: {
            date: { gte: addDays(today, -7) },
            status: "CANCELLED",
            cancellationReason: { startsWith: "Center closed:" },
            replacedBy: null,
            courseOffering: { enrolments: { some: { studentId: student.id, status: "ACTIVE" } } },
          },
          include: { courseOffering: { include: { subject: true } } },
          orderBy: { date: "desc" },
        }),
      ]);
      for (const invoice of unpaid) {
        notifications.push({
          id: `invoice-${invoice.id}`,
          at: invoice.issuedOn,
          title:
            invoice.status === "OVERDUE"
              ? `Fee overdue — ${formatMoney(invoice.total)}`
              : `Fee due ${formatDate(invoice.dueDate)}`,
          detail: `Invoice for ${invoice.period.code}. Pay at the center counter.`,
          tone: invoice.status === "OVERDUE" ? "error" : "warning",
        });
      }
      for (const invoice of unpaid) {
        if (!invoice.lastRemindedAt || invoice.lastRemindedAt < addDays(today, -3)) continue;
        notifications.push({
          id: `reminder-${invoice.id}`,
          at: invoice.lastRemindedAt,
          title: `Reminder: ${monthLabel(invoice.period.code)} invoice still unpaid`,
          detail: `The center reminded you about this ${formatMoney(invoice.total)} invoice — pay at the counter to clear it.`,
          tone: "warning",
        });
      }

      for (const invite of invites) {
        notifications.push({
          id: `invite-${invite.courseOfferingId}`,
          at: invite.enrolledAt,
          title: `Invited to ${invite.courseOffering.subject.name}`,
          detail: "Accept or decline on your Classes page.",
        });
      }

      for (const homework of dueSoon) {
        notifications.push({
          id: `hw-${homework.id}`,
          at: homework.createdAt,
          title: `${homework.title} due ${formatDate(homework.dueDate)}`,
          detail: `${homework.courseOffering.subject.name} — not submitted yet.`,
          tone: "warning",
        });
      }

      for (const submission of graded) {
        notifications.push({
          id: `graded-${submission.id}`,
          at: submission.gradedAt!,
          title: `"${submission.homework.title}" graded`,
          detail:
            submission.score === null
              ? `${submission.homework.courseOffering.subject.name} — open it to read the feedback.`
              : `${submission.homework.courseOffering.subject.name} — ${submission.score}/${submission.maxScoreSnapshot}.`,
        });
      }

      const nowMinutes = minutesNowAtCenter();
      for (const session of recentlyMissed) {
        const alreadyEnded =
          session.date.getTime() < today.getTime() || nowMinutes >= session.endTime;
        if (!alreadyEnded) continue;
        const mark = session.attendance[0]?.status;
        if (mark === "PRESENT" || mark === "LATE" || mark === "EXCUSED") continue;
        if (session.sessionReplacementDetailOriginalSessions.length > 0) continue;
        notifications.push({
          id: `missed-${session.id}`,
          at: session.date,
          title: `Missed ${session.courseOffering.subject.name} on ${formatDate(session.date)}`,
          detail: "Request a reschedule from Application > Reschedule Class.",
          tone: "error",
        });
      }

      for (const session of closureCancellations) {
        notifications.push({
          id: `closure-${session.id}`,
          at: session.date,
          title: `${session.courseOffering.subject.name} cancelled on ${formatDate(session.date)}`,
          detail: `${session.cancellationReason} — your tutor will propose a replacement.`,
          tone: "warning",
        });
      }
      break;
    }

    case "TUTOR": {
      const [
        ungraded,
        closuresNeedingReplacement,
        pendingReplacements,
        openCover,
        reviewedReplacements,
        approvedMakeups,
        reviewedClassChanges,
        recentSubmissions,
        recentUnsubmits,
      ] = await Promise.all([
        prisma.quizSubmission.aggregate({
          where: { gradedAt: null, quiz: { courseOffering: { tutor: { userId: user.id } } } },
          _count: true,
          _max: { submittedAt: true },
        }),
        prisma.classSession.aggregate({
          where: {
            status: "CANCELLED",
            cancellationReason: { startsWith: "Center closed:" },
            replacedBy: null,
            replacementClassDetailOriginalSessions: { none: { approvalRequest: { status: "PENDING" } } },
            courseOffering: { tutor: { userId: user.id } },
          },
          _count: true,
          _max: { date: true },
        }),
        prisma.approvalRequest.aggregate({
          where: {
            requestKind: ApprovalKind.REPLACEMENT_CLASS,
            status: "PENDING",
            replacementClassDetails: {
              some: { originalSession: { courseOffering: { tutor: { userId: user.id } } } },
            },
          },
          _count: true,
          _max: { createdAt: true },
        }),
        prisma.mCCover.aggregate({
          where: {
            coverTutorId: null,
            classSession: { date: { gte: today }, status: { not: "CANCELLED" } },
            leaveRequest: { requesterId: { not: user.id } },
          },
          _count: { _all: true },
          _max: { createdAt: true },
        }),
        prisma.replacementClassDetail.findMany({
          where: {
            approvalRequest: {
              requesterId: user.id,
              status: { in: ["APPROVED", "REJECTED"] },
              reviewedAt: { gte: addDays(today, -7) },
            },
          },
          include: {
            originalSession: { include: { courseOffering: { include: { subject: true } } } },
            approvalRequest: { select: { status: true, reviewedAt: true } },
          },
          orderBy: { approvalRequest: { reviewedAt: "desc" } },
          take: 10,
        }),
        prisma.sessionReplacementDetail.findMany({
          where: {
            approvalRequest: { status: "APPROVED", reviewedAt: { gte: addDays(today, -7) } },
            substituteSession: { courseOffering: { tutor: { userId: user.id } } },
          },
          include: {
            student: { include: { user: true } },
            originalSession: true,
            substituteSession: { include: { courseOffering: { include: { subject: true } } } },
            approvalRequest: { select: { reviewedAt: true } },
          },
          orderBy: { approvalRequest: { reviewedAt: "desc" } },
          take: 10,
        }),
        prisma.classChangeDetail.findMany({
          where: {
            approvalRequest: { status: "APPROVED", reviewedAt: { gte: addDays(today, -7) } },
            OR: [
              { toCourseOffering: { tutor: { userId: user.id } } },
              { fromCourseOffering: { tutor: { userId: user.id } } },
            ],
          },
          include: {
            student: { include: { user: true } },
            fromCourseOffering: { include: { subject: true, tutor: true } },
            toCourseOffering: { include: { subject: true, tutor: true } },
            approvalRequest: { select: { reviewedAt: true } },
          },
          orderBy: { approvalRequest: { reviewedAt: "desc" } },
          take: 10,
        }),
        prisma.homeworkSubmission.findMany({
          where: {
            status: "SUBMITTED",
            submittedAt: { gte: addDays(today, -7) },
            homework: { courseOffering: { tutor: { userId: user.id } } },
          },
          include: {
            homework: {
              select: { title: true, courseOffering: { select: { subject: { select: { name: true } } } } },
            },
            student: { select: { user: { select: { name: true } } } },
          },
          orderBy: { submittedAt: "desc" },
          take: 10,
        }),
        prisma.homeworkUnsubmitLog.findMany({
          where: {
            unsubmittedAt: { gte: addDays(today, -7) },
            homework: { courseOffering: { tutor: { userId: user.id } } },
          },
          include: {
            homework: {
              select: { title: true, courseOffering: { select: { subject: { select: { name: true } } } } },
            },
            student: { select: { user: { select: { name: true } } } },
          },
          orderBy: { unsubmittedAt: "desc" },
          take: 10,
        }),
      ]);
      if (ungraded._count > 0) {
        notifications.push({
          id: "grading",
          at: ungraded._max.submittedAt ?? today,
          title: `${ungraded._count} quiz submission${ungraded._count === 1 ? "" : "s"} to confirm`,
          detail: "Open the gradebook to confirm scores and add feedback.",
          tone: "warning",
        });
      }
      if (closuresNeedingReplacement._count > 0) {
        const count = closuresNeedingReplacement._count;
        notifications.push({
          id: "closures",
          at: closuresNeedingReplacement._max.date ?? today,
          title: `${count} class${count === 1 ? "" : "es"} cancelled by a center closure`,
          detail: "Propose a replacement from your Timetable.",
          tone: "error",
        });
      }

      if (pendingReplacements._count > 0) {
        const count = pendingReplacements._count;
        notifications.push({
          id: "replacements",
          at: pendingReplacements._max.createdAt ?? today,
          title: `${count} replacement request${count === 1 ? "" : "s"} awaiting admin`,
          detail: "You'll be notified here once an admin decides.",
        });
      }

      if (openCover._count._all > 0) {
        const count = openCover._count._all;
        notifications.push({
          id: "cover-open",
          at: openCover._max.createdAt ?? today,
          title: `${count} class${count === 1 ? "" : "es"} need a cover tutor`,
          detail: "Apply from Application > Cover if you can take one.",
          tone: "warning",
        });
      }

      for (const request of reviewedReplacements) {
        const subjectName = request.originalSession.courseOffering.subject.name;
        notifications.push({
          id: `replacement-reviewed-${request.approvalRequestId}`,
          at: request.approvalRequest.reviewedAt!,
          title:
            request.approvalRequest.status === "APPROVED"
              ? `Replacement approved — ${subjectName}`
              : `Replacement rejected — ${subjectName}`,
          detail:
            request.approvalRequest.status === "APPROVED"
              ? "The original session is now cancelled and the new one is on the timetable."
              : "Ask again with a different date or time.",
          tone: request.approvalRequest.status === "APPROVED" ? undefined : "error",
        });
      }

      for (const booking of approvedMakeups) {
        const subjectName = booking.substituteSession.courseOffering.subject.name;
        notifications.push({
          id: `makeup-${booking.approvalRequestId}`,
          at: booking.approvalRequest.reviewedAt!,
          title: `${booking.student.user.name} added to ${formatDate(booking.substituteSession.date)}'s ${subjectName} class`,
          detail: `Makeup for the class they missed on ${formatDate(booking.originalSession.date)}.`,
        });
      }

      for (const request of reviewedClassChanges) {
        const gained = request.toCourseOffering.tutor.userId === user.id;
        const subjectName = gained
          ? request.toCourseOffering.subject.name
          : request.fromCourseOffering.subject.name;
        notifications.push({
          id: `class-change-${request.approvalRequestId}`,
          at: request.approvalRequest.reviewedAt!,
          title: gained
            ? `${request.student.user.name} added to your ${subjectName} class`
            : `${request.student.user.name} moved out of your ${subjectName} class`,
          detail: gained
            ? "Approved class change — they'll show up on the roster next session."
            : "Approved class change — moved to a different slot.",
        });
      }

      for (const submission of recentSubmissions) {
        notifications.push({
          id: `submission-${submission.id}`,
          at: submission.submittedAt!,
          title: `${submission.student.user.name} submitted "${submission.homework.title}"`,
          detail: `${submission.homework.courseOffering.subject.name} — ${formatDateTime(submission.submittedAt!)}`,
        });
      }

      for (const log of recentUnsubmits) {
        notifications.push({
          id: `unsubmit-${log.id}`,
          at: log.unsubmittedAt,
          title: `${log.student.user.name} unsubmitted "${log.homework.title}"`,
          detail: `${log.homework.courseOffering.subject.name} — ${formatDateTime(log.unsubmittedAt)}`,
          tone: "warning",
        });
      }
      break;
    }

    case "ADMIN":
    case "SYSTEM_ADMIN": {
      const [
        bankChanges,
        pendingUsers,
        pendingByKind,
        overdue,
        autoBilled,
        noShows,
      ] = await Promise.all([
        prisma.auditLog.findMany({
          where: {
            action: BANK_DETAILS_CHANGED,
            createdAt: { gte: addDays(today, -14) },
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            createdAt: true,
            actor: { select: { name: true, role: true } },
          },
        }),
        prisma.user.aggregate({
          where: { status: "PENDING" },
          _count: true,
          _max: { createdAt: true },
        }),
        prisma.approvalRequest.groupBy({
          by: ["requestKind"],
          where: {
            requestKind: { in: PENDING_APPROVAL_QUEUES.map((queue) => queue.kind) },
            status: "PENDING",
          },
          _count: { _all: true },
          _max: { createdAt: true },
        }),
        prisma.invoice.aggregate({
          where: { status: "OVERDUE" },
          _count: true,
          _max: { dueDate: true },
        }),
        prisma.invoice.findMany({
          where: { autoBilled: true, issuedOn: { gte: addDays(today, -3) } },
          select: { issuedOn: true, period: { select: { code: true } } },
        }),
        prisma.pickupDropLog.findMany({
          where: { type: "NO_SHOW", timestamp: { gte: addDays(today, -3) } },
          orderBy: { timestamp: "desc" },
          take: 10,
          select: {
            id: true,
            timestamp: true,
            reservation: {
              select: {
                student: { select: { user: { select: { name: true } } } },
                route: { select: { name: true } },
              },
            },
          },
        }),
      ]);
      for (const change of bankChanges) {
        notifications.push({
          id: `bank-${change.id}`,
          at: change.createdAt,
          title: `${change.actor?.name ?? "Someone"} changed their bank details`,
          detail: `${humanise(change.actor?.role ?? "Staff")} — updated ${formatDate(change.createdAt)}. Check it before the next payroll run.`,
          tone: "warning",
        });
      }

      if (pendingUsers._count > 0) {
        notifications.push({
          id: "users",
          at: pendingUsers._max.createdAt ?? today,
          title: `${pendingUsers._count} account${pendingUsers._count === 1 ? "" : "s"} awaiting approval`,
          detail: "New registrations cannot sign in until approved.",
          tone: "warning",
          href: "/admin/users?status=PENDING",
        });
      }

      const pendingFor = new Map(pendingByKind.map((row) => [row.requestKind, row]));

      for (const queue of PENDING_APPROVAL_QUEUES) {
        const pending = pendingFor.get(queue.kind);
        if (!pending) continue;
        const count = pending._count._all;
        notifications.push({
          id: `pending-${queue.kind}`,
          at: pending._max.createdAt ?? today,
          title: `${count} ${queue.noun}${count === 1 ? "" : "s"} to review`,
          detail: queue.detail,
          tone: "warning",
          href: queue.href,
        });
      }

      if (overdue._count > 0) {
        notifications.push({
          id: "overdue",
          at: overdue._max.dueDate ?? today,
          title: `${overdue._count} overdue invoice${overdue._count === 1 ? "" : "s"}`,
          detail: "Follow up with the families concerned.",
          tone: "error",
          href: "/admin/fees?status=OVERDUE",
        });
      }

      if (autoBilled.length > 0) {
        const periods = [...new Set(autoBilled.map((row) => row.period.code))];
        notifications.push({
          id: "auto-billed",
          at: autoBilled.reduce(
            (latest, row) => (row.issuedOn > latest ? row.issuedOn : latest),
            autoBilled[0].issuedOn,
          ),
          title: `${autoBilled.length} invoice${autoBilled.length === 1 ? "" : "s"} billed automatically`,
          detail: `Raised for ${periods.map(monthLabel).join(", ")} without anyone clicking a button. Review them in Fee Management.`,
        });
      }

      for (const log of noShows) {
        notifications.push({
          id: `no-show-${log.id}`,
          at: log.timestamp,
          title: `${log.reservation.student.user.name} was not at pickup`,
          detail: `${log.reservation.route.name} — marked by the driver at ${formatDateTime(log.timestamp)}. The family has been told in-app.`,
          tone: "error",
        });
      }
      break;
    }

    case "PARENT": {
      const [
        invoices,
        absences,
        noShows,
        mcDecisions,
      ] = await Promise.all([
        prisma.invoice.findMany({
          where: {
            status: { in: ["UNPAID", "OVERDUE"] },
            student: { guardians: { some: { parent: { userId: user.id } } } },
          },
          include: { student: { include: { user: true } }, period: { select: { code: true } } },
        }),
        prisma.attendance.findMany({
          where: {
            status: "ABSENT",
            classSession: { date: { gte: addDays(today, -3) } },
            student: { guardians: { some: { parent: { userId: user.id } } } },
          },
          include: {
            student: { include: { user: true } },
            classSession: { include: { courseOffering: { include: { subject: true } } } },
          },
          orderBy: { markedAt: "desc" },
          take: 20,
        }),
        prisma.pickupDropLog.findMany({
          where: {
            type: "NO_SHOW",
            timestamp: { gte: addDays(today, -3) },
            reservation: { student: { guardians: { some: { parent: { userId: user.id } } } } },
          },
          orderBy: { timestamp: "desc" },
          take: 10,
          select: {
            id: true,
            timestamp: true,
            reservation: {
              select: {
                student: { select: { user: { select: { name: true } } } },
                route: { select: { name: true } },
              },
            },
          },
        }),
        prisma.leaveRequestDetail.findMany({
          where: {
            approvalRequest: {
              requesterId: user.id,
              status: { in: ["APPROVED", "REJECTED"] },
              reviewedAt: { gte: addDays(today, -3) },
            },
          },
          select: {
            approvalRequestId: true,
            dateFrom: true,
            dateTo: true,
            category: true,
            approvalRequest: { select: { status: true, reviewedAt: true } },
          },
          orderBy: { approvalRequest: { reviewedAt: "desc" } },
        }),
      ]);
      for (const invoice of invoices) {
        notifications.push({
          id: `invoice-${invoice.id}`,
          at: invoice.issuedOn,
          title: `${invoice.student.user.name} — ${formatMoney(invoice.total)} ${
            invoice.status === "OVERDUE" ? "overdue" : "due"
          }`,
          detail: `Invoice for ${invoice.period.code}, due ${formatDate(invoice.dueDate)}.`,
          tone: invoice.status === "OVERDUE" ? "error" : "warning",
        });
      }
      for (const invoice of invoices) {
        if (!invoice.lastRemindedAt || invoice.lastRemindedAt < addDays(today, -3)) continue;
        notifications.push({
          id: `reminder-${invoice.id}`,
          at: invoice.lastRemindedAt,
          title: `Reminder: ${invoice.student.user.name}'s fee still unpaid`,
          detail: `The center reminded you about the ${monthLabel(invoice.period.code)} invoice, due ${formatDate(invoice.dueDate)}.`,
          tone: "warning",
        });
      }

      for (const row of absences) {
        notifications.push({
          id: `absence-${row.id}`,
          at: row.markedAt,
          title: `${row.student.user.name} marked absent`,
          detail: `${row.classSession.courseOffering.subject.name}, ${formatDate(row.classSession.date)}.`,
          tone: "error",
        });
      }

      for (const log of noShows) {
        notifications.push({
          id: `no-show-${log.id}`,
          at: log.timestamp,
          title: `${log.reservation.student.user.name} was not at pickup`,
          detail: `The driver on ${log.reservation.route.name} waited and marked them as not shown up at ${formatDateTime(log.timestamp)}.`,
          tone: "error",
        });
      }

      for (const mc of mcDecisions) {
        notifications.push({
          id: `mc-${mc.approvalRequestId}`,
          at: mc.approvalRequest.reviewedAt!,
          title: `MC application ${mc.approvalRequest.status === "APPROVED" ? "approved" : "rejected"}`,
          detail: `${mc.category?.label ?? "Leave"}, ${formatDate(mc.dateFrom)}${
            mc.dateFrom.getTime() !== mc.dateTo.getTime() ? ` – ${formatDate(mc.dateTo)}` : ""
          }.`,
          tone: mc.approvalRequest.status === "APPROVED" ? "neutral" : "error",
        });
      }
      break;
    }

    case "DRIVER": {
      const driver = await prisma.driverProfile.findUnique({
        where: { userId: user.id },
        select: { id: true, onDuty: true },
      });
      if (!driver) break;

      if (driver.onDuty) {
        notifications.push({
          id: "duty",
          at: new Date(),
          unread: false,
          title: "You are on duty",
          detail:
            "Location updates only while this tab stays open and in the foreground.",
        });
      }

      const routeChanges = await prisma.approvalRequest.aggregate({
        where: {
          requestKind: ApprovalKind.ROUTE_CHANGE,
          status: "PENDING",
          routeChangeDetails: { some: { requestedRoute: { driverId: driver.id } } },
        },
        _count: { _all: true },
        _max: { createdAt: true },
      });
      if (routeChanges._count._all > 0) {
        const count = routeChanges._count._all;
        notifications.push({
          id: "route-changes",
          at: routeChanges._max.createdAt ?? today,
          title: `${count} route change request${count === 1 ? "" : "s"} for your route`,
          detail: "An admin decides these — the roster changes once they do.",
        });
      }
      break;
    }
  }

  return notifications;
}

async function payslipNotifications(user: SessionUser, today: Date): Promise<Notification[]> {
  if (user.role === "STUDENT" || user.role === "PARENT") return [];
  const recentPayslips = await prisma.payslip.findMany({
    where: { userId: user.id, generatedAt: { gte: addDays(today, -3) } },
    orderBy: { generatedAt: "desc" },
    include: { period: { select: { code: true } } },
  });
  return recentPayslips.map((slip) => ({
    id: `payslip-${slip.id}`,
    at: slip.generatedAt!,
    title: `Payslip ready — ${monthLabel(slip.period.code)}`,
    detail: `${formatMoney(slip.netPay)} net pay. View or download it from Payroll.`,
  }));
}

export async function getNotifications(user: SessionUser): Promise<Notification[]> {
  const today = startOfToday();
  const [forRole, payslips, notices, seen, stored] = await Promise.all([
    roleNotifications(user, today),
    payslipNotifications(user, today),
    listAnnouncementsFor(user.role, user.id),
    prisma.user.findUnique({
      where: { id: user.id },
      select: { notificationsSeenAt: true },
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: STORED_NOTIFICATION_LIMIT,
    }),
  ]);
  const notifications: Notification[] = [...forRole, ...payslips];

  for (const notice of notices.filter((row) => row.unread)) {
    notifications.push({
      id: `notice-${notice.id}`,
      at: notice.createdAt,
      title: notice.title,
      detail: notice.body,
      tone:
        notice.tone === "URGENT"
          ? "error"
          : notice.tone === "WARNING"
            ? "warning"
            : "neutral",
    });
  }

  const seenAt = seen?.notificationsSeenAt ?? null;

  for (const row of stored) {
    notifications.push({
      id: `stored-${row.id}`,
      at: row.createdAt,
      title: row.title,
      detail: row.detail,
      tone: STORED_TONE[row.tone],
      href: row.href ?? undefined,
    });
  }

  return notifications
    .map((notification) => ({
      ...notification,
      unread:
        notification.unread === false
          ? false
          : seenAt === null || notification.at > seenAt,
    }))
    .sort((a, b) => b.at.getTime() - a.at.getTime());
}
