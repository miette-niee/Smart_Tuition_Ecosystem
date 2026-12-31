import { prisma } from "@/models/db/prisma";
import { addDays, minutesNowAtCenter, startOfToday, toDateKey } from "@/lib/dateTime";
import { formatDate } from "@/lib/format";
import {
  attendanceBelowThreshold,
  attendanceNotMarked,
  centreAttendanceDipped,
  childDidNotArrive,
  threeAbsencesInARow,
} from "../alerts";

const ARRIVAL_GRACE_MINUTES = 15;
const AT_RISK_PERCENT = 75;
const ABSENCE_STREAK = 3;
const MIN_SESSIONS_FOR_RATE = 8;
const WEEKLY_TARGET_PERCENT = 85;

export async function sweepMissingArrivals(): Promise<number> {
  const today = startOfToday();
  const nowMinutes = minutesNowAtCenter();

  const running = await prisma.classSession.findMany({
    where: {
      date: today,
      status: "SCHEDULED",
      startTime: { lte: nowMinutes - ARRIVAL_GRACE_MINUTES },
      endTime: { gt: nowMinutes },
    },
    select: {
      id: true,
      courseOffering: {
        select: {
          subject: { select: { name: true } },
          enrolments: {
            where: { status: "ACTIVE" },
            select: { studentId: true, student: { select: { user: { select: { name: true } } } } },
          },
        },
      },
      attendance: { select: { studentId: true } },
    },
  });

  let sent = 0;
  for (const session of running) {
    const marked = new Set(session.attendance.map((row) => row.studentId));
    for (const enrolment of session.courseOffering.enrolments) {
      if (marked.has(enrolment.studentId)) continue;
      await childDidNotArrive(enrolment.studentId, {
        studentName: enrolment.student.user.name,
        subject: session.courseOffering.subject.name,
        sessionId: session.id,
      });
      sent += 1;
    }
  }
  return sent;
}

export async function sweepUnmarkedRegisters(): Promise<number> {
  const today = startOfToday();
  const nowMinutes = minutesNowAtCenter();

  const finished = await prisma.classSession.findMany({
    where: { date: today, status: "SCHEDULED", endTime: { lte: nowMinutes }, attendance: { none: {} } },
    select: {
      id: true,
      date: true,
      courseOffering: {
        select: {
          subject: { select: { name: true } },
          tutor: { select: { userId: true } },
        },
      },
    },
  });

  for (const session of finished) {
    await attendanceNotMarked(session.courseOffering.tutor.userId, {
      subject: session.courseOffering.subject.name,
      date: formatDate(session.date),
      sessionId: session.id,
    });
  }
  return finished.length;
}

const RATE_WINDOW_DAYS = 90;

export async function sweepAttendanceRates(): Promise<number> {
  const grouped = await prisma.attendance.groupBy({
    by: ["studentId", "status"],
    where: { classSession: { date: { gte: addDays(startOfToday(), -RATE_WINDOW_DAYS) } } },
    _count: { _all: true },
  });

  const totals = new Map<string, { present: number; all: number }>();
  for (const row of grouped) {
    const entry = totals.get(row.studentId) ?? { present: 0, all: 0 };
    entry.all += row._count._all;
    if (row.status === "PRESENT" || row.status === "LATE" || row.status === "EXCUSED") {
      entry.present += row._count._all;
    }
    totals.set(row.studentId, entry);
  }

  let sent = 0;
  for (const [studentId, entry] of totals) {
    if (entry.all < MIN_SESSIONS_FOR_RATE) continue;
    const rate = Math.round((entry.present / entry.all) * 100);
    if (rate >= AT_RISK_PERCENT) continue;
    await attendanceBelowThreshold(studentId, { rate });
    sent += 1;
  }
  return sent;
}

export async function sweepAbsenceStreaks(): Promise<number> {
  const recent = await prisma.attendance.findMany({
    where: { classSession: { date: { gte: addDays(startOfToday(), -30) } } },
    orderBy: [{ studentId: "asc" }, { classSession: { date: "desc" } }],
    select: {
      studentId: true,
      status: true,
      classSessionId: true,
      student: { select: { user: { select: { name: true } } } },
    },
  });

  const streaks = new Map<string, { count: number; name: string; sessionId: string }>();
  for (const row of recent) {
    const entry = streaks.get(row.studentId);
    if (!entry) {
      streaks.set(row.studentId, {
        count: row.status === "ABSENT" ? 1 : 0,
        name: row.student.user.name,
        sessionId: row.classSessionId,
      });
      continue;
    }
    if (entry.count === 0) continue;
    if (row.status === "ABSENT") entry.count += 1;
    else entry.count = 0;
  }

  let sent = 0;
  for (const [studentId, entry] of streaks) {
    if (entry.count < ABSENCE_STREAK) continue;
    await threeAbsencesInARow(studentId, { studentName: entry.name, sessionId: entry.sessionId });
    sent += 1;
  }
  return sent;
}

export async function sweepWeeklyCentreAttendance(): Promise<number> {
  const today = startOfToday();
  const weekStart = addDays(today, -7);

  const grouped = await prisma.attendance.groupBy({
    by: ["status"],
    where: { classSession: { date: { gte: weekStart, lt: today } } },
    _count: { _all: true },
  });

  const all = grouped.reduce((sum, row) => sum + row._count._all, 0);
  if (all < MIN_SESSIONS_FOR_RATE) return 0;
  const present = grouped
    .filter((row) => row.status === "PRESENT" || row.status === "LATE" || row.status === "EXCUSED")
    .reduce((sum, row) => sum + row._count._all, 0);

  const rate = Math.round((present / all) * 100);
  if (rate >= WEEKLY_TARGET_PERCENT) return 0;

  await centreAttendanceDipped({ rate, week: toDateKey(weekStart) });
  return 1;
}
