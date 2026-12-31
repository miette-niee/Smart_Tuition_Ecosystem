import { ApprovalKind, type AttendanceStatus, type InvoiceStatus } from "@prisma/client";
import { MFA_REQUIRED_ROLES } from "@/middleware/auth/totp";
import { prisma } from "@/models/db/prisma";
import { addDays, startOfToday, startOfWeek, toDateKey } from "./common";
import { getReports } from "./admin";
import { getEnrolmentMomentum, momentumWindowStart } from "./trends";
import {
  averageOf,
  counted,
  daysUntil,
  homeworkOutcome,
  ratePercent,
  recentChange,
  monthCode,
  monthlyAttendanceRates,
  recentMonthCodes,
  scoreBandCounts,
  scorePercent,
  startOfMonth,
  tallyBy,
  tallyRate,
  topTotals,
  weekdayRates,
  weekIndexOf,
  weekStarts,
  weeklyMomentum,
  type HomeworkOutcome,
  type Tally,
} from "@/lib/insights";

export const INSIGHT_WINDOW_DAYS = 30;
export const SCORE_WINDOW_DAYS = 90;
export const ATTENDANCE_TREND_WEEKS = 8;
export const REVENUE_MONTHS = 6;
export const WATCH_LIST_SIZE = 5;
export const TUTOR_TREND_WEEKS = 6;
export const SIGNUP_MONTHS = 6;
export const ATTENDANCE_MONTHS = 4;
export const HOMEWORK_TREND_MONTHS = 3;
export const SCORE_TIMELINE_SIZE = 8;
export const PICKUP_TREND_WEEKS = 8;
export const RANKED_LIST_SIZE = 8;
const WATCH_ATTENDANCE_BELOW = 75;
const WATCH_SCORE_BELOW = 50;
const MIN_MARKED_SESSIONS = 3;

const QUEUE_ROUTES: Partial<Record<ApprovalKind, { href: string; label: string }>> = {
  LEAVE: { href: "/admin/mc", label: "MC applications to review" },
  REPLACEMENT_CLASS: { href: "/admin/replacements", label: "Replacement classes to sign off" },
  CLASS_CHANGE: { href: "/admin/class-changes", label: "Class change requests" },
  SESSION_REPLACEMENT: { href: "/admin/session-replacements", label: "Session reschedule requests" },
  EXPENSE_CLAIM: { href: "/admin/claims", label: "Expense claims to approve" },
  ROUTE_CHANGE: { href: "/admin/transport", label: "Transport route changes" },
};

const OPEN_INVOICE_STATUSES: InvoiceStatus[] = ["UNPAID", "PARTIAL", "OVERDUE"];

function sumOf(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

function collectedOn(invoice: { status: InvoiceStatus; total: unknown; payments: { amount: unknown }[] }): number {
  const paid = sumOf(invoice.payments.map((payment) => Number(payment.amount)));
  return invoice.status === "PAID" ? Math.max(paid, Number(invoice.total)) : paid;
}

function weeklyAttendance(rows: { status: AttendanceStatus; date: Date }[], firstWeek: Date, weeks: number) {
  const tallies = tallyBy(
    rows.filter((row) => row.date >= firstWeek),
    (row) => String(weekIndexOf(row.date, firstWeek)),
    (row) => counted(row.status),
  );
  return weekStarts(firstWeek, weeks).map((start, index) => ({
    start,
    rate: tallyRate(tallies.get(String(index))),
    marked: tallies.get(String(index))?.total ?? 0,
  }));
}

export async function getAdminInsights() {
  const today = startOfToday();
  const months = recentMonthCodes(today, REVENUE_MONTHS);
  const thisWeek = startOfWeek();
  const firstWeek = startOfWeek(-(ATTENDANCE_TREND_WEEKS - 1));
  const thisMonth = startOfMonth(today);
  const lastMonth = startOfMonth(today, -1);

  const [
    invoices,
    invoiceMix,
    attendance,
    offerings,
    studentsByGrade,
    gradeLevels,
    joinedThisMonth,
    joinedLastMonth,
    pendingByKind,
    weekSessions,
    reports,
    enrolmentMomentum,
  ] = await Promise.all([
    prisma.invoice.findMany({
      where: { deletedAt: null, status: { not: "CANCELLED" }, period: { code: { in: months } } },
      select: { total: true, status: true, period: { select: { code: true } }, payments: { select: { amount: true } } },
    }),
    prisma.invoice.groupBy({
      by: ["status"],
      where: { deletedAt: null, status: { not: "CANCELLED" } },
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.attendance.findMany({
      where: { classSession: { date: { gte: firstWeek, lt: addDays(thisWeek, 7) } } },
      select: { status: true, classSession: { select: { date: true } } },
    }),
    prisma.courseOffering.findMany({
      where: { deletedAt: null, archivedAt: null },
      select: {
        id: true,
        name: true,
        capacity: true,
        subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
        _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
      },
    }),
    prisma.studentProfile.groupBy({
      by: ["gradeLevelId"],
      where: { deletedAt: null, user: { status: "ACTIVE", deletedAt: null } },
      _count: { _all: true },
    }),
    prisma.gradeLevel.findMany({ select: { id: true, label: true }, orderBy: { sortOrder: "asc" } }),
    prisma.studentProfile.count({ where: { deletedAt: null, enrolledOn: { gte: thisMonth } } }),
    prisma.studentProfile.count({ where: { deletedAt: null, enrolledOn: { gte: lastMonth, lt: thisMonth } } }),
    prisma.approvalRequest.groupBy({ by: ["requestKind"], where: { status: "PENDING" }, _count: { _all: true } }),
    prisma.classSession.findMany({
      where: { date: { gte: thisWeek, lt: addDays(thisWeek, 7) }, status: { not: "CANCELLED" } },
      select: {
        startTime: true,
        endTime: true,
        courseOffering: { select: { tutor: { select: { user: { select: { name: true } } } } } },
      },
    }),
    getReports(),
    getEnrolmentMomentum({ archivedAt: null }),
  ]);

  const revenue = months.map((code) => {
    const inPeriod = invoices.filter((invoice) => invoice.period.code === code);
    return {
      code,
      billed: sumOf(inPeriod.map((invoice) => Number(invoice.total))),
      collected: sumOf(inPeriod.map(collectedOn)),
    };
  });

  const weeks = weeklyAttendance(
    attendance.map((row) => ({ status: row.status, date: row.classSession.date })),
    firstWeek,
    ATTENDANCE_TREND_WEEKS,
  );
  const lastFourWeeks = weeks.slice(-4);
  const priorFourWeeks = weeks.slice(-8, -4);
  const averageRate = (rows: typeof weeks) => averageOf(rows.flatMap((week) => (week.rate === null ? [] : [week.rate])));

  const classes = offerings
    .filter((offering) => offering.capacity > 0)
    .map((offering) => ({
      id: offering.id,
      name: offering.name ?? offering.subject.name,
      gradeLevel: offering.subject.gradeLevel.label,
      enrolled: offering._count.enrolments,
      capacity: offering.capacity,
      fill: Math.round((offering._count.enrolments / offering.capacity) * 100),
    }));
  const seats = sumOf(classes.map((row) => row.capacity));
  const filled = sumOf(classes.map((row) => Math.min(row.enrolled, row.capacity)));

  const recentAttendance = attendance.filter((row) => row.classSession.date >= addDays(firstWeek, 7 * (ATTENDANCE_TREND_WEEKS - 4)));
  const statusCount = (status: AttendanceStatus) => recentAttendance.filter((row) => row.status === status).length;

  const gradeCounts = new Map(studentsByGrade.map((row) => [row.gradeLevelId, row._count._all]));

  return {
    revenue,
    thisMonthRevenue: revenue.at(-1)!,
    lastMonthRevenue: revenue.at(-2)!,
    invoiceMix: invoiceMix.map((row) => ({
      status: row.status,
      amount: Number(row._sum.total ?? 0),
      count: row._count._all,
    })),
    attendanceWeeks: weeks,
    attendanceRecent: averageRate(lastFourWeeks),
    attendancePrior: averageRate(priorFourWeeks),
    classFill: {
      rate: ratePercent(filled, seats),
      filled,
      seats,
      fullest: [...classes].sort((a, b) => b.fill - a.fill).slice(0, WATCH_LIST_SIZE),
      underHalf: classes.filter((row) => row.fill < 50).length,
      total: classes.length,
    },
    studentsByGrade: gradeLevels
      .map((grade) => ({ label: grade.label, count: gradeCounts.get(grade.id) ?? 0 }))
      .filter((grade) => grade.count > 0),
    joinedThisMonth,
    joinedLastMonth,
    enrolmentMomentum,
    sessionsThisWeek: weekSessions.length,
    tutorHours: topTotals(
      weekSessions,
      (session) => session.courseOffering.tutor.user.name,
      (session) => (session.endTime - session.startTime) / 60,
      RANKED_LIST_SIZE,
    ),
    enrolmentsBySubject: topTotals(
      offerings,
      (offering) => offering.subject.name,
      (offering) => offering._count.enrolments,
      RANKED_LIST_SIZE,
    ),
    attendanceMix: {
      present: statusCount("PRESENT"),
      late: statusCount("LATE"),
      absent: statusCount("ABSENT"),
      excused: statusCount("EXCUSED"),
    },
    attendanceByWeekday: weekdayRates(
      attendance,
      (row) => row.classSession.date,
      (row) => counted(row.status),
    ),
    queue: pendingByKind.flatMap((row) => {
      const route = QUEUE_ROUTES[row.requestKind];
      return route ? [{ ...route, count: row._count._all }] : [];
    }),
    atRisk: reports.atRisk.slice(0, WATCH_LIST_SIZE),
    atRiskTotal: reports.atRiskTotal,
  };
}

export type AdminInsights = Awaited<ReturnType<typeof getAdminInsights>>;

export async function getSystemInsights() {
  const now = new Date();
  const today = startOfToday();
  const firstDay = addDays(today, -6);
  const dayAgo = new Date(now.getTime() - 86_400_000);
  const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);

  const signupMonths = recentMonthCodes(today, SIGNUP_MONTHS);

  const thisWeek = startOfWeek();
  const [
    byRole,
    pendingUsers,
    suspendedUsers,
    signedInThisWeek,
    staff,
    staffWithMfa,
    weekErrors,
    latestErrors,
    openReports,
    signups,
    newOpenReports,
    oldestPendingUser,
  ] = await Promise.all([
      prisma.user.groupBy({ by: ["role"], where: { deletedAt: null, status: "ACTIVE" }, _count: { _all: true } }),
      prisma.user.count({ where: { deletedAt: null, status: "PENDING" } }),
      prisma.user.count({ where: { deletedAt: null, status: "SUSPENDED" } }),
      prisma.user.count({ where: { deletedAt: null, lastLoginAt: { gte: weekAgo } } }),
      prisma.user.count({ where: { deletedAt: null, status: "ACTIVE", role: { in: [...MFA_REQUIRED_ROLES] } } }),
      prisma.user.count({
        where: { deletedAt: null, status: "ACTIVE", role: { in: [...MFA_REQUIRED_ROLES] }, totpEnabledAt: { not: null } },
      }),
      prisma.errorLog.findMany({ where: { createdAt: { gte: firstDay } }, select: { createdAt: true } }),
      prisma.errorLog.findMany({
        orderBy: { createdAt: "desc" },
        take: WATCH_LIST_SIZE,
        select: { id: true, message: true, path: true, source: true, createdAt: true },
      }),
      prisma.appReport.count({ where: { status: "OPEN" } }),
      prisma.user.findMany({
        where: { deletedAt: null, createdAt: { gte: startOfMonth(today, 1 - SIGNUP_MONTHS) } },
        select: { createdAt: true },
      }),
      prisma.appReport.findMany({
        where: { status: "OPEN", createdAt: { gte: momentumWindowStart(thisWeek) } },
        select: { createdAt: true },
      }),
      prisma.user.aggregate({ where: { deletedAt: null, status: "PENDING" }, _min: { createdAt: true } }),
    ]);

  const errorsByDay = new Map<string, number>();
  for (const row of weekErrors) {
    const key = toDateKey(startOfToday(row.createdAt));
    errorsByDay.set(key, (errorsByDay.get(key) ?? 0) + 1);
  }
  const activeUsers = sumOf(byRole.map((row) => row._count._all));

  return {
    activeUsers,
    usersByRole: byRole
      .map((row) => ({ role: row.role, count: row._count._all }))
      .sort((a, b) => b.count - a.count),
    pendingUsers,
    oldestPendingUserAt: oldestPendingUser._min.createdAt,
    suspendedUsers,
    signedInThisWeek,
    signInRate: ratePercent(signedInThisWeek, activeUsers),
    staffMfaRate: ratePercent(staffWithMfa, staff),
    staffWithoutMfa: staff - staffWithMfa,
    errorsToday: weekErrors.filter((row) => row.createdAt >= dayAgo).length,
    errorsDayBefore: weekErrors.filter((row) => row.createdAt >= twoDaysAgo && row.createdAt < dayAgo).length,
    errorsThisWeek: weekErrors.length,
    errorDays: Array.from({ length: 7 }, (_, index) => {
      const day = addDays(firstDay, index);
      return { day, count: errorsByDay.get(toDateKey(day)) ?? 0 };
    }),
    latestErrors,
    openReports,
    openReportMomentum: weeklyMomentum(
      newOpenReports.map((report) => ({ at: report.createdAt, by: 1 })),
      thisWeek,
    ),
    signupsByMonth: signupMonths.map((code) => ({
      code,
      count: signups.filter((user) => monthCode(startOfToday(user.createdAt)) === code).length,
    })),
  };
}

export type SystemInsights = Awaited<ReturnType<typeof getSystemInsights>>;

export async function getTutorInsights(tutorId: string) {
  const today = startOfToday();
  const since = addDays(today, -INSIGHT_WINDOW_DAYS);
  const weekStart = startOfWeek();
  const trendStart = startOfWeek(1 - TUTOR_TREND_WEEKS);

  const [offerings, trendAttendance, quizScores, homework, weekSessions, lastWeekSessions, enrolmentMomentum] = await Promise.all([
    prisma.courseOffering.findMany({
      where: { tutorId, deletedAt: null, archivedAt: null },
      select: {
        id: true,
        name: true,
        subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
        _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    prisma.attendance.findMany({
      where: { classSession: { date: { gte: trendStart, lte: today }, courseOffering: { tutorId } } },
      select: { status: true, studentId: true, classSession: { select: { courseOfferingId: true, date: true } } },
    }),
    prisma.quizSubmission.findMany({
      where: {
        score: { not: null },
        submittedAt: { gte: addDays(today, -SCORE_WINDOW_DAYS) },
        quiz: { courseOffering: { tutorId } },
      },
      select: { score: true, maxScoreSnapshot: true, studentId: true, quiz: { select: { courseOfferingId: true } } },
    }),
    prisma.homework.findMany({
      where: { courseOffering: { tutorId, deletedAt: null, archivedAt: null }, dueDate: { gte: since, lt: today } },
      select: {
        id: true,
        title: true,
        dueDate: true,
        courseOfferingId: true,
        courseOffering: {
          select: {
            subject: { select: { name: true } },
            _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
          },
        },
        _count: { select: { submissions: { where: { status: "SUBMITTED" } } } },
      },
      orderBy: { dueDate: "desc" },
    }),
    prisma.classSession.findMany({
      where: { courseOffering: { tutorId }, date: { gte: weekStart, lt: addDays(weekStart, 7) }, status: { not: "CANCELLED" } },
      select: { date: true, startTime: true, endTime: true },
    }),
    prisma.classSession.findMany({
      where: { courseOffering: { tutorId }, date: { gte: addDays(weekStart, -7), lt: weekStart }, status: { not: "CANCELLED" } },
      select: { startTime: true, endTime: true },
    }),
    getEnrolmentMomentum({ tutorId, archivedAt: null }),
  ]);

  const attendance = trendAttendance.filter((row) => row.classSession.date >= since);
  const tutorWeeks = weeklyAttendance(
    trendAttendance.map((row) => ({ status: row.status, date: row.classSession.date })),
    trendStart,
    TUTOR_TREND_WEEKS,
  );
  const attendanceByClass = tallyBy(attendance, (row) => row.classSession.courseOfferingId, (row) => counted(row.status));
  const scoresByClass = new Map<string, number[]>();
  const scoresByStudent = new Map<string, number[]>();
  for (const row of quizScores) {
    const percent = scorePercent(row.score ?? 0, row.maxScoreSnapshot);
    scoresByClass.set(row.quiz.courseOfferingId, [...(scoresByClass.get(row.quiz.courseOfferingId) ?? []), percent]);
    scoresByStudent.set(row.studentId, [...(scoresByStudent.get(row.studentId) ?? []), percent]);
  }
  const homeworkByClass = new Map<string, Tally>();
  for (const item of homework) {
    const tally = homeworkByClass.get(item.courseOfferingId) ?? { hits: 0, total: 0 };
    tally.hits += Math.min(item._count.submissions, item.courseOffering._count.enrolments);
    tally.total += item.courseOffering._count.enrolments;
    homeworkByClass.set(item.courseOfferingId, tally);
  }

  const studentAttendance = tallyBy(attendance, (row) => row.studentId, (row) => counted(row.status));
  const flagged = [...new Set([...studentAttendance.keys(), ...scoresByStudent.keys()])].flatMap((studentId) => {
    const tally = studentAttendance.get(studentId);
    const rate = tally && tally.total >= MIN_MARKED_SESSIONS ? tallyRate(tally) : null;
    const average = averageOf(scoresByStudent.get(studentId) ?? []);
    const reasons = [
      ...(rate !== null && rate < WATCH_ATTENDANCE_BELOW ? [`${rate}% attendance`] : []),
      ...(average !== null && average < WATCH_SCORE_BELOW ? [`${average}% quiz average`] : []),
    ];
    return reasons.length > 0 ? [{ studentId, rate, average, reasons }] : [];
  });
  const flaggedNames = await prisma.studentProfile.findMany({
    where: { id: { in: flagged.map((row) => row.studentId) } },
    select: { id: true, user: { select: { name: true } } },
  });
  const nameOf = new Map(flaggedNames.map((row) => [row.id, row.user.name]));

  return {
    classes: offerings.map((offering) => ({
      id: offering.id,
      name: offering.name ?? offering.subject.name,
      gradeLevel: offering.subject.gradeLevel.label,
      students: offering._count.enrolments,
      attendanceRate: tallyRate(attendanceByClass.get(offering.id)),
      quizAverage: averageOf(scoresByClass.get(offering.id) ?? []),
      homeworkRate: tallyRate(homeworkByClass.get(offering.id)),
    })),
    attendanceRate: tallyRate({
      hits: attendance.filter((row) => counted(row.status)).length,
      total: attendance.length,
    }),
    quizAverage: averageOf(quizScores.map((row) => scorePercent(row.score ?? 0, row.maxScoreSnapshot))),
    scoreBands: scoreBandCounts(quizScores.map((row) => scorePercent(row.score ?? 0, row.maxScoreSnapshot))),
    attendanceWeeks: tutorWeeks,
    attendanceWeeklyChange: recentChange(
      tutorWeeks.flatMap((week) => (week.rate === null ? [] : [week.rate])).reverse(),
    ),
    recentHomework: homework.slice(0, WATCH_LIST_SIZE).map((item) => ({
      id: item.id,
      title: item.title,
      subject: item.courseOffering.subject.name,
      dueDate: item.dueDate,
      submitted: Math.min(item._count.submissions, item.courseOffering._count.enrolments),
      expected: item.courseOffering._count.enrolments,
    })),
    week: {
      sessions: weekSessions.length,
      taught: weekSessions.filter((session) => session.date < today).length,
      minutes: sumOf(weekSessions.map((session) => session.endTime - session.startTime)),
      lastWeekMinutes: sumOf(lastWeekSessions.map((session) => session.endTime - session.startTime)),
    },
    enrolmentMomentum,
    watchList: flagged
      .map((row) => ({ ...row, name: nameOf.get(row.studentId) ?? "Student" }))
      .sort((a, b) => (a.rate ?? 100) - (b.rate ?? 100) || (a.average ?? 100) - (b.average ?? 100))
      .slice(0, WATCH_LIST_SIZE),
    watchTotal: flagged.length,
  };
}

export type TutorInsights = Awaited<ReturnType<typeof getTutorInsights>>;

export async function getStudentInsights(studentId: string) {
  const today = startOfToday();
  const since = addDays(today, -INSIGHT_WINDOW_DAYS);
  const weekStart = startOfWeek();

  const unsubmitted = {
    courseOffering: { enrolments: { some: { studentId, status: "ACTIVE" as const } } },
    submissions: { none: { studentId, status: "SUBMITTED" as const } },
  };

  const [attendance, tests, enrolments, openInvoices, programmeEnrolments, weekSessions, outstandingHomework, overdueHomework] =
    await Promise.all([
    prisma.attendance.findMany({
      where: { studentId },
      select: {
        status: true,
        classSession: { select: { date: true, courseOffering: { select: { subject: { select: { name: true } } } } } },
      },
      orderBy: { classSession: { date: "desc" } },
    }),
    prisma.testResult.findMany({
      where: { studentId },
      select: { id: true, testName: true, score: true, maxScore: true, date: true, subject: { select: { name: true } } },
      orderBy: { date: "desc" },
    }),
    prisma.enrolment.findMany({
      where: { studentId, status: "ACTIVE" },
      select: { courseOfferingId: true, enrolledAt: true },
    }),
    prisma.invoice.findMany({
      where: { studentId, deletedAt: null, status: { in: OPEN_INVOICE_STATUSES } },
      select: { total: true, dueDate: true, status: true, payments: { select: { amount: true } } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.programmeEnrolment.findMany({
      where: { studentId, status: "ACTIVE" },
      select: { programmeId: true, programme: { select: { name: true } } },
    }),
    prisma.classSession.count({
      where: {
        date: { gte: weekStart, lt: addDays(weekStart, 7) },
        status: { not: "CANCELLED" },
        courseOffering: { enrolments: { some: { studentId, status: "ACTIVE" } } },
      },
    }),
    prisma.homework.count({ where: unsubmitted }),
    prisma.homework.count({ where: { ...unsubmitted, dueDate: { lt: today } } }),
  ]);

  const enrolledAt = new Map(enrolments.map((row) => [row.courseOfferingId, row.enrolledAt]));
  const [homework, programmes] = await Promise.all([
    prisma.homework.findMany({
      where: {
        courseOfferingId: { in: [...enrolledAt.keys()] },
        dueDate: { gte: addDays(today, -SCORE_WINDOW_DAYS), lt: today },
      },
      select: {
        dueDate: true,
        courseOfferingId: true,
        submissions: { where: { studentId, status: "SUBMITTED" }, select: { submittedAt: true } },
      },
    }),
    Promise.all(
      programmeEnrolments.map(async (row) => {
        const [lessons, completed] = await Promise.all([
          prisma.programmeLesson.count({ where: { status: "PUBLISHED", module: { level: { programmeId: row.programmeId } } } }),
          prisma.programmeProgress.count({
            where: {
              studentId,
              programmeId: row.programmeId,
              status: "COMPLETED",
              lesson: { status: "PUBLISHED", module: { level: { programmeId: row.programmeId } } },
            },
          }),
        ]);
        return { id: row.programmeId, name: row.programme.name, lessons, completed, rate: ratePercent(completed, lessons) };
      }),
    ),
  ]);

  const outcomes: Record<HomeworkOutcome, number> = { onTime: 0, late: 0, missed: 0 };
  const onTimeByMonth = new Map<string, Tally>();
  for (const item of homework) {
    const joined = enrolledAt.get(item.courseOfferingId);
    if (joined && item.dueDate < joined) continue;
    const outcome = homeworkOutcome(item.dueDate, item.submissions[0]?.submittedAt ?? null);
    outcomes[outcome]++;
    const month = onTimeByMonth.get(monthCode(item.dueDate)) ?? { hits: 0, total: 0 };
    month.total++;
    if (outcome === "onTime") month.hits++;
    onTimeByMonth.set(monthCode(item.dueDate), month);
  }
  const homeworkDue = outcomes.onTime + outcomes.late + outcomes.missed;

  const recentAttendance = attendance.filter((row) => row.classSession.date >= since);
  const priorAttendance = attendance.filter(
    (row) => row.classSession.date < since && row.classSession.date >= addDays(since, -INSIGHT_WINDOW_DAYS),
  );
  const rateOf = (rows: typeof attendance) =>
    ratePercent(rows.filter((row) => counted(row.status)).length, rows.length);

  const bySubject = tallyBy(attendance, (row) => row.classSession.courseOffering.subject.name, (row) => counted(row.status));
  const scoresBySubject = new Map<string, number[]>();
  for (const test of tests) {
    scoresBySubject.set(test.subject.name, [
      ...(scoresBySubject.get(test.subject.name) ?? []),
      scorePercent(test.score, test.maxScore),
    ]);
  }

  const owed = openInvoices.map((invoice) => ({
    dueDate: invoice.dueDate,
    overdue: invoice.status === "OVERDUE" || invoice.dueDate < today,
    balance: Math.max(0, Number(invoice.total) - sumOf(invoice.payments.map((payment) => Number(payment.amount)))),
  }));

  return {
    attendanceRate: rateOf(attendance),
    attendanceRecent: rateOf(recentAttendance),
    attendancePrior: rateOf(priorAttendance),
    attendanceBySubject: [...bySubject.entries()]
      .map(([subject, tally]) => ({ subject, rate: tallyRate(tally), marked: tally.total }))
      .sort((a, b) => a.subject.localeCompare(b.subject)),
    recentStatuses: attendance
      .slice(0, 10)
      .reverse()
      .map((row) => ({ status: row.status, date: row.classSession.date, subject: row.classSession.courseOffering.subject.name })),
    scoreAverage: averageOf(tests.map((test) => scorePercent(test.score, test.maxScore))),
    scoreChange: recentChange(tests.map((test) => scorePercent(test.score, test.maxScore))),
    scoresBySubject: [...scoresBySubject.entries()]
      .map(([subject, scores]) => ({
        subject,
        average: averageOf(scores),
        tests: scores.length,
        change: recentChange(scores),
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject)),
    scoreTimeline: tests
      .slice(0, SCORE_TIMELINE_SIZE)
      .reverse()
      .map((test) => ({
        id: test.id,
        testName: test.testName,
        subject: test.subject.name,
        date: test.date,
        percent: scorePercent(test.score, test.maxScore),
      })),
    attendanceByMonth: monthlyAttendanceRates(
      attendance.map((row) => ({ status: row.status, date: row.classSession.date })),
      today,
      ATTENDANCE_MONTHS,
    ),
    recentResults: tests.slice(0, 4).map((test) => ({
      id: test.id,
      testName: test.testName,
      subject: test.subject.name,
      date: test.date,
      score: test.score,
      maxScore: test.maxScore,
      percent: scorePercent(test.score, test.maxScore),
    })),
    homework: {
      ...outcomes,
      due: homeworkDue,
      onTimeRate: ratePercent(outcomes.onTime, homeworkDue),
      onTimeByMonth: recentMonthCodes(today, HOMEWORK_TREND_MONTHS).map((code) => ({
        code,
        rate: tallyRate(onTimeByMonth.get(code)),
      })),
      outstanding: outstandingHomework,
      overdue: overdueHomework,
    },
    fees: {
      outstanding: sumOf(owed.map((row) => row.balance)),
      overdueCount: owed.filter((row) => row.overdue).length,
      openCount: owed.length,
      nextDue: owed.find((row) => !row.overdue)?.dueDate ?? null,
    },
    programmes,
    classesThisWeek: weekSessions,
  };
}

export type StudentInsights = Awaited<ReturnType<typeof getStudentInsights>>;

export async function getDriverInsights(driverId: string) {
  const today = startOfToday();
  const monthStart = startOfMonth(today);
  const trendStart = startOfWeek(1 - PICKUP_TREND_WEEKS);
  const lastMonthStart = startOfMonth(today, -1);
  const sameDayLastMonth = addDays(lastMonthStart, daysUntil(today, monthStart) + 1);
  const lastMonthToDateEnd = sameDayLastMonth < monthStart ? sameDayLastMonth : monthStart;
  const earliest = trendStart < lastMonthStart ? trendStart : lastMonthStart;

  const [logs, driver, assignment] = await Promise.all([
    prisma.pickupDropLog.findMany({
      where: { timestamp: { gte: earliest }, reservation: { route: { driverId } } },
      select: { type: true, timestamp: true },
    }),
    prisma.driverProfile.findUnique({ where: { id: driverId }, select: { licenseExpiry: true } }),
    prisma.driverVehicleAssignment.findFirst({
      where: { driverId, assignedTo: null },
      orderBy: { assignedFrom: "desc" },
      select: { vehicle: { select: { roadTaxExpiry: true, insuranceExpiry: true, inspectionDue: true } } },
    }),
  ]);

  const monthLogs = logs.filter((log) => log.timestamp >= monthStart);
  const pickups = monthLogs.filter((log) => log.type === "PICKUP");
  const pickupsByWeek = tallyBy(
    logs.filter((log) => log.type === "PICKUP" && log.timestamp >= trendStart),
    (log) => String(weekIndexOf(startOfToday(log.timestamp), trendStart)),
    () => true,
  );
  const noShows = monthLogs.filter((log) => log.type === "NO_SHOW").length;
  const pickupsLastMonthToDate = logs.filter((log) => {
    const day = startOfToday(log.timestamp);
    return log.type === "PICKUP" && day >= lastMonthStart && day < lastMonthToDateEnd;
  }).length;
  const expiryOf = (date: Date | null | undefined) => (date ? daysUntil(date, today) : null);

  return {
    month: {
      pickups: pickups.length,
      pickupsLastMonthToDate,
      dropOffs: monthLogs.filter((log) => log.type === "DROP").length,
      noShows,
      daysDriven: new Set(pickups.map((log) => toDateKey(startOfToday(log.timestamp)))).size,
      noShowRate: ratePercent(noShows, pickups.length + noShows),
    },
    weeklyPickups: weekStarts(trendStart, PICKUP_TREND_WEEKS).map((start, index) => ({
      start,
      count: pickupsByWeek.get(String(index))?.total ?? 0,
    })),
    compliance: [
      { label: "Driving licence", daysLeft: expiryOf(driver?.licenseExpiry) },
      ...(assignment
        ? [
            { label: "Road tax", daysLeft: expiryOf(assignment.vehicle.roadTaxExpiry) },
            { label: "Insurance", daysLeft: expiryOf(assignment.vehicle.insuranceExpiry) },
            { label: "Inspection", daysLeft: expiryOf(assignment.vehicle.inspectionDue) },
          ]
        : []),
    ],
  };
}

export type DriverInsights = Awaited<ReturnType<typeof getDriverInsights>>;

