import { prisma } from "@/models/db/prisma";
import { addDays, minutesNowAtCenter, startOfToday, toDateKey } from "@/lib/dateTime";
import { formatDate, formatTime, formatTimeRange } from "@/lib/format";
import {
  classCapacityAlert,
  classStartsSoon,
  classStartsSoonForTutor,
  holidayComingUp,
  homeworkDueTomorrow,
  homeworkMissed,
  roomDoubleBooked,
  submissionsWaiting,
} from "../alerts";

const REMINDER_WINDOW_MINUTES = 60;
const GRADING_BACKLOG_DAYS = 3;
const UNDER_ENROLLED_SEATS = 3;
const HOLIDAY_LOOKAHEAD_DAYS = 7;

export async function sweepUpcomingClasses(): Promise<number> {
  const today = startOfToday();
  const nowMinutes = minutesNowAtCenter();

  const soon = await prisma.classSession.findMany({
    where: {
      date: today,
      status: "SCHEDULED",
      startTime: { gt: nowMinutes, lte: nowMinutes + REMINDER_WINDOW_MINUTES },
    },
    select: {
      id: true,
      startTime: true,
      room: { select: { name: true } },
      courseOffering: {
        select: {
          id: true,
          room: { select: { name: true } },
          subject: { select: { name: true } },
          tutor: { select: { userId: true } },
        },
      },
    },
  });

  for (const session of soon) {
    const subject = session.courseOffering.subject.name;
    const time = formatTime(session.startTime);
    await classStartsSoon(session.courseOffering.id, {
      subject,
      time,
      room: session.room?.name ?? session.courseOffering.room?.name ?? null,
      sessionId: session.id,
    });
    await classStartsSoonForTutor(session.courseOffering.tutor.userId, {
      subject,
      time,
      sessionId: session.id,
    });
  }
  return soon.length;
}

export async function sweepUpcomingHolidays(): Promise<number> {
  const today = startOfToday();
  const holidays = await prisma.holiday.findMany({
    where: { date: { gte: today, lt: addDays(today, HOLIDAY_LOOKAHEAD_DAYS) } },
    select: { id: true, label: true, date: true },
  });
  if (holidays.length === 0) return 0;

  const everyone = await prisma.user.findMany({
    where: { status: "ACTIVE" },
    select: { id: true },
  });
  const userIds = everyone.map((user) => user.id);

  for (const holiday of holidays) {
    await holidayComingUp(userIds, {
      label: holiday.label,
      date: formatDate(holiday.date),
      holidayId: holiday.id,
    });
  }
  return holidays.length;
}

export async function sweepRoomClashes(): Promise<number> {
  const today = startOfToday();
  const sessions = await prisma.classSession.findMany({
    where: { date: { gte: today, lt: addDays(today, 7) }, status: { not: "CANCELLED" } },
    select: {
      id: true,
      date: true,
      startTime: true,
      endTime: true,
      room: { select: { id: true, name: true } },
      courseOffering: {
        select: { subject: { select: { name: true } }, room: { select: { id: true, name: true } } },
      },
    },
  });

  const byRoomAndDay = new Map<string, typeof sessions>();
  for (const session of sessions) {
    const room = session.room ?? session.courseOffering.room;
    if (!room) continue;
    const key = `${room.id}|${toDateKey(session.date)}`;
    const bucket = byRoomAndDay.get(key) ?? [];
    bucket.push(session);
    byRoomAndDay.set(key, bucket);
  }

  let clashes = 0;
  for (const bucket of byRoomAndDay.values()) {
    const ordered = [...bucket].sort((a, b) => a.startTime - b.startTime);
    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1];
      const current = ordered[index];
      if (current.startTime >= previous.endTime) continue;

      const room = current.room ?? current.courseOffering.room;
      await roomDoubleBooked({
        room: room?.name ?? "A room",
        date: formatDate(current.date),
        detail: `${previous.courseOffering.subject.name} (${formatTimeRange(previous.startTime, previous.endTime)}) overlaps ${current.courseOffering.subject.name} (${formatTimeRange(current.startTime, current.endTime)}).`,
        ref: `${previous.id}:${current.id}`,
      });
      clashes += 1;
    }
  }
  return clashes;
}

export async function sweepClassCapacity(): Promise<number> {
  const offerings = await prisma.courseOffering.findMany({
    where: { deletedAt: null, archivedAt: null },
    select: {
      id: true,
      capacity: true,
      subject: { select: { name: true } },
      _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
    },
  });

  let sent = 0;
  for (const offering of offerings) {
    const taken = offering._count.enrolments;
    if (taken >= offering.capacity) {
      await classCapacityAlert({
        subject: offering.subject.name,
        message: `Full at ${taken} of ${offering.capacity} seats.`,
        offeringId: offering.id,
        state: "full",
      });
      sent += 1;
    } else if (taken > 0 && taken <= UNDER_ENROLLED_SEATS) {
      await classCapacityAlert({
        subject: offering.subject.name,
        message: `Only ${taken} of ${offering.capacity} seats taken.`,
        offeringId: offering.id,
        state: "under",
      });
      sent += 1;
    }
  }
  return sent;
}

export async function sweepHomeworkDeadlines(): Promise<number> {
  const today = startOfToday();
  const tomorrow = addDays(today, 1);

  const dueTomorrow = await prisma.homework.findMany({
    where: { dueDate: { gte: tomorrow, lt: addDays(today, 2) } },
    select: {
      id: true,
      title: true,
      courseOffering: {
        select: {
          subject: { select: { name: true } },
          enrolments: { where: { status: "ACTIVE" }, select: { studentId: true } },
        },
      },
      submissions: { where: { submittedAt: { not: null } }, select: { studentId: true } },
    },
  });

  const overdue = await prisma.homework.findMany({
    where: { dueDate: { gte: addDays(today, -7), lt: today } },
    select: {
      id: true,
      title: true,
      courseOffering: {
        select: {
          subject: { select: { name: true } },
          enrolments: { where: { status: "ACTIVE" }, select: { studentId: true } },
        },
      },
      submissions: { where: { submittedAt: { not: null } }, select: { studentId: true } },
    },
  });

  const overdueIds = new Set(overdue.map((row) => row.id));

  let sent = 0;
  for (const homework of [...dueTomorrow, ...overdue]) {
    const submitted = new Set(homework.submissions.map((row) => row.studentId));
    const missing = homework.courseOffering.enrolments.filter(
      (enrolment) => !submitted.has(enrolment.studentId),
    );
    const isOverdue = overdueIds.has(homework.id);
    for (const enrolment of missing) {
      const payload = {
        title: homework.title,
        subject: homework.courseOffering.subject.name,
        homeworkId: homework.id,
      };
      await (isOverdue
        ? homeworkMissed(enrolment.studentId, payload)
        : homeworkDueTomorrow(enrolment.studentId, payload));
      sent += 1;
    }
  }
  return sent;
}

export async function sweepGradingBacklog(): Promise<number> {
  const cutoff = addDays(startOfToday(), -GRADING_BACKLOG_DAYS);

  const pending = await prisma.homeworkSubmission.findMany({
    where: { gradedAt: null, submittedAt: { not: null, lt: cutoff } },
    select: {
      submittedAt: true,
      homework: { select: { courseOffering: { select: { tutor: { select: { userId: true } } } } } },
    },
  });

  const byTutor = new Map<string, { count: number; oldest: Date }>();
  for (const submission of pending) {
    if (!submission.submittedAt) continue;
    const tutorUserId = submission.homework.courseOffering.tutor.userId;
    const entry = byTutor.get(tutorUserId);
    if (!entry) {
      byTutor.set(tutorUserId, { count: 1, oldest: submission.submittedAt });
      continue;
    }
    entry.count += 1;
    if (submission.submittedAt < entry.oldest) entry.oldest = submission.submittedAt;
  }

  const now = Date.now();
  for (const [tutorUserId, entry] of byTutor) {
    await submissionsWaiting(tutorUserId, {
      count: entry.count,
      oldestDays: Math.max(1, Math.floor((now - entry.oldest.getTime()) / 86_400_000)),
    });
  }
  return byTutor.size;
}
