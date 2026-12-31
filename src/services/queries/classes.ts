import { prisma } from "@/models/db/prisma";
import type { TableParams } from "./table";
import { toSkipTake } from "./table";
import { toDateKey } from "@/lib/dateTime";

export async function listClassCards() {
  const offerings = await prisma.courseOffering.findMany({
    where: { deletedAt: null },
    include: {
      subject: { include: { gradeLevel: true } },
      tutor: { include: { user: true } },
      room: true,
      _count: {
        select: {
          enrolments: { where: { status: "ACTIVE" } },
          sessions: true,
        },
      },
    },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });

  const attended = await prisma.$queryRaw<
    { offeringId: string; present: number; total: number }[]
  >`
    SELECT co.id AS "offeringId",
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE a.status IN ('PRESENT', 'LATE'))::int AS present
    FROM attendance a
    JOIN class_session cs ON cs.id = a.class_session_id
    JOIN course_offering co ON co.id = cs.course_offering_id
    WHERE co.deleted_at IS NULL
    GROUP BY co.id
  `;
  const tally = new Map(
    attended.map((row) => [row.offeringId, { present: row.present, total: row.total }]),
  );

  return offerings.map((offering) => {
    const entry = tally.get(offering.id);
    return {
      id: offering.id,
      subject: offering.subject.name,
      level: offering.subject.gradeLevel.label,
      code: offering.subject.code,
      tutor: offering.tutor.user.name,
      dayOfWeek: offering.dayOfWeek,
      startTime: offering.startTime,
      endTime: offering.endTime,
      room: offering.room?.name ?? null,
      capacity: offering.capacity,
      enrolled: offering._count.enrolments,
      sessions: offering._count.sessions,
      attendanceRate:
        !entry || entry.total === 0
          ? null
          : Math.round((entry.present / entry.total) * 100),
      markedAttendance: entry?.total ?? 0,
    };
  });
}

export type ClassCard = Awaited<ReturnType<typeof listClassCards>>[number];

export function summariseClasses(cards: ClassCard[]) {
  const byDay = new Map<number, { enrolled: number; present: number; total: number }>();
  const byHour = new Map<number, { enrolled: number; present: number; total: number }>();

  for (const card of cards) {
    const hour = Math.floor(card.startTime / 60);
    for (const [map, key] of [
      [byDay, card.dayOfWeek],
      [byHour, hour],
    ] as const) {
      const entry = map.get(key) ?? { enrolled: 0, present: 0, total: 0 };
      entry.enrolled += card.enrolled;
      entry.total += card.markedAttendance;
      if (card.attendanceRate !== null) {
        entry.present += Math.round(
          (card.attendanceRate / 100) * card.markedAttendance,
        );
      }
      map.set(key, entry);
    }
  }

  const biggest = [...cards].sort((a, b) => b.enrolled - a.enrolled)[0] ?? null;

  const busiestDay =
    [...byDay.entries()].sort((a, b) => b[1].enrolled - a[1].enrolled)[0] ?? null;
  const busiestHour =
    [...byHour.entries()].sort((a, b) => b[1].enrolled - a[1].enrolled)[0] ?? null;

  const totalSeats = cards.reduce((sum, card) => sum + card.capacity, 0);
  const totalEnrolled = cards.reduce((sum, card) => sum + card.enrolled, 0);

  return {
    biggest,
    busiestDay: busiestDay
      ? { dayOfWeek: busiestDay[0], enrolled: busiestDay[1].enrolled }
      : null,
    busiestHour: busiestHour
      ? { hour: busiestHour[0], enrolled: busiestHour[1].enrolled }
      : null,
    totalSeats,
    totalEnrolled,
    utilisation:
      totalSeats === 0 ? null : Math.round((totalEnrolled / totalSeats) * 100),
    byDay: [...byDay.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([dayOfWeek, value]) => ({ dayOfWeek, ...value })),
    byHour: [...byHour.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([hour, value]) => ({ hour, ...value })),
  };
}

export async function getClassDetail(courseOfferingId: string) {
  return prisma.courseOffering.findFirst({
    where: { id: courseOfferingId, deletedAt: null },
    include: {
      subject: { include: { gradeLevel: true } },
      tutor: { include: { user: true } },
      room: true,
      _count: {
        select: {
          enrolments: { where: { status: "ACTIVE" } },
          sessions: true,
          homework: true,
          quizzes: true,
        },
      },
    },
  });
}

export async function getClassRoster(
  courseOfferingId: string,
  params: TableParams,
) {
  const search = params.q
    ? {
        student: {
          user: { name: { contains: params.q, mode: "insensitive" as const } },
        },
      }
    : {};

  const where = {
    courseOfferingId,
    status: "ACTIVE" as const,
    ...search,
  };

  const orderBy =
    params.sort === "name" || !params.sort
      ? { student: { user: { name: params.dir } } }
      : { enrolledAt: params.dir };

  const total = await prisma.enrolment.count({ where });
  const clamped = {
    ...params,
    page: Math.min(
      Math.max(1, params.page),
      Math.max(1, Math.ceil(total / params.pageSize)),
    ),
  };

  const [enrolments, sessions] = await Promise.all([
    prisma.enrolment.findMany({
      where,
      include: { student: { include: { user: true, gradeLevel: true } } },
      orderBy,
      ...toSkipTake(clamped),
    }),
    prisma.classSession.findMany({
      where: { courseOfferingId, status: { not: "CANCELLED" } },
      select: { id: true },
    }),
  ]);

  const studentIds = enrolments.map((enrolment) => enrolment.studentId);
  const sessionIds = sessions.map((session) => session.id);

  if (studentIds.length === 0) {
    return { rows: [], total };
  }

  const [attendance, participation, homeworkTotal, submissions, scores] =
    await Promise.all([
      prisma.attendance.groupBy({
        by: ["studentId", "status"],
        where: { studentId: { in: studentIds }, classSessionId: { in: sessionIds } },
        _count: { _all: true },
      }),
      prisma.attendance.findMany({
        where: {
          studentId: { in: studentIds },
          classSessionId: { in: sessionIds },
        },
        select: {
          studentId: true,
          askedQuestion: true,
          answeredQuestion: true,
        },
      }),
      prisma.homework.count({ where: { courseOfferingId } }),
      prisma.homeworkSubmission.groupBy({
        by: ["studentId"],
        where: {
          studentId: { in: studentIds },
          homework: { courseOfferingId },
        },
        _count: { _all: true },
      }),
      prisma.quizSubmission.groupBy({
        by: ["studentId"],
        where: {
          studentId: { in: studentIds },
          quiz: { courseOfferingId },
          gradedAt: { not: null },
        },
        _avg: { score: true },
        _sum: { maxScore: true },
        _count: { _all: true },
      }),
    ]);

  const attendanceBy = new Map<string, { present: number; total: number }>();
  for (const row of attendance) {
    const entry = attendanceBy.get(row.studentId) ?? { present: 0, total: 0 };
    entry.total += row._count._all;
    if (row.status === "PRESENT" || row.status === "LATE") {
      entry.present += row._count._all;
    }
    attendanceBy.set(row.studentId, entry);
  }

  const participationBy = new Map<string, { engaged: number; total: number }>();
  for (const row of participation) {
    const entry = participationBy.get(row.studentId) ?? { engaged: 0, total: 0 };
    entry.total++;
    if (row.askedQuestion || row.answeredQuestion) entry.engaged++;
    participationBy.set(row.studentId, entry);
  }

  const submittedBy = new Map(
    submissions.map((row) => [row.studentId, row._count._all]),
  );
  const scoreBy = new Map(
    scores.map((row) => [
      row.studentId,
      {
        average: row._avg.score,
        attempts: row._count._all,
      },
    ]),
  );

  const rows = enrolments.map((enrolment) => {
    const attend = attendanceBy.get(enrolment.studentId);
    const engage = participationBy.get(enrolment.studentId);
    const submitted = submittedBy.get(enrolment.studentId) ?? 0;
    const score = scoreBy.get(enrolment.studentId);

    return {
      enrolmentId: enrolment.id,
      studentId: enrolment.studentId,
      name: enrolment.student.user.name,
      email: enrolment.student.user.email,
      gradeLevel: enrolment.student.gradeLevel.label,
      school: enrolment.student.school,
      attendanceRate:
        !attend || attend.total === 0
          ? null
          : Math.round((attend.present / attend.total) * 100),
      sessionsMarked: attend?.total ?? 0,
      participationRate:
        !engage || engage.total === 0
          ? null
          : Math.round((engage.engaged / engage.total) * 100),
      homeworkDone: submitted,
      homeworkTotal,
      homeworkRate:
        homeworkTotal === 0
          ? null
          : Math.round((submitted / homeworkTotal) * 100),
      quizAverage: score?.average === null || score?.average === undefined
        ? null
        : Math.round(score.average),
      quizAttempts: score?.attempts ?? 0,
    };
  });

  return { rows, total };
}

export type RosterRow = Awaited<ReturnType<typeof getClassRoster>>["rows"][number];

export async function getClassAttendancePattern(courseOfferingId: string) {
  const rows = await prisma.attendance.findMany({
    where: { classSession: { courseOfferingId } },
    select: {
      status: true,
      classSession: { select: { date: true, startTime: true } },
    },
  });

  const byDate = new Map<string, { present: number; total: number }>();
  for (const row of rows) {
    const key = toDateKey(row.classSession.date);
    const entry = byDate.get(key) ?? { present: 0, total: 0 };
    entry.total++;
    if (row.status === "PRESENT" || row.status === "LATE") entry.present++;
    byDate.set(key, entry);
  }

  return [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, value]) => ({
      date,
      percent:
        value.total === 0 ? 0 : Math.round((value.present / value.total) * 100),
      total: value.total,
    }));
}
