import { AttachmentOwner, CommentOwner, ConversationKind, PinOwner, ReactionOwner } from "@prisma/client";
import {
  attachmentsByOwner,
  attachmentsFor,
} from "@/services/files/attachments";
import { prisma } from "@/models/db/prisma";
import { requireStudentProfile } from "@/middleware/auth/guards";
import { addDays, minutesNowAtCenter, startOfToday, startOfWeek } from "./common";
import { seededShuffle, type QuizQuestion } from "@/services/quiz";
import { isClassworkArchived } from "@/lib/format";
import { tallyReactions } from "@/services/reactions";
import { getHomeworkCommentThread, getQuizSubmissionCommentThread } from "@/services/comments";
import { loadConversationMessages } from "@/services/conversations";
import { getLiveQuizzesForStudentClasswork } from "./liveQuiz";
import { getCurrentVehiclesByDriverId } from "./driver";

export async function getStudentId(userId: string) {
  return (await requireStudentProfile(userId)).id;
}

export async function getStudentThreads(userId: string) {
  const studentId = await getStudentId(userId);

  const [conversations, tutors] = await Promise.all([
    prisma.conversation.findMany({
      where: { kind: ConversationKind.PARENT_TUTOR, studentContextId: studentId },
      include: { conversationParticipants: { select: { userId: true, participantRole: true } } },
    }),
    prisma.tutorProfile.findMany({
      where: {
        offerings: {
          some: { enrolments: { some: { studentId, status: "ACTIVE" } } },
        },
      },
      include: {
        user: true,
        offerings: {
          where: { enrolments: { some: { studentId, status: "ACTIVE" } } },
          include: { subject: { include: { gradeLevel: true } } },
        },
      },
    }),
  ]);

  const tutorIdByUserId = new Map(tutors.map((tutor) => [tutor.userId, tutor.id]));
  const threads = await Promise.all(
    conversations.map(async (conversation) => {
      const tutorParticipant = conversation.conversationParticipants.find(
        (p) => p.participantRole === "TUTOR",
      );
      return {
        id: conversation.id,
        tutorId: tutorParticipant ? (tutorIdByUserId.get(tutorParticipant.userId) ?? "") : "",
        messages: await loadConversationMessages(conversation.id, userId),
      };
    }),
  );

  return { studentId, threads, tutors };
}

export async function getNextClasses(studentId: string, take = 3) {
  return prisma.classSession.findMany({
    where: {
      date: { gt: startOfToday() },
      status: "SCHEDULED",
      courseOffering: {
        enrolments: { some: { studentId, status: "ACTIVE" } },
      },
    },
    include: {
      room: { select: { name: true } },
      courseOffering: {
        include: {
          room: { select: { name: true } },
          subject: { include: { gradeLevel: true } },
          tutor: { include: { user: true } },
        },
      },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take,
  });
}

export async function getTodayClasses(studentId: string) {
  const today = startOfToday();
  return prisma.classSession.findMany({
    where: {
      date: today,
      status: { not: "CANCELLED" },
      courseOffering: {
        enrolments: { some: { studentId, status: "ACTIVE" } },
      },
    },
    include: {
      room: { select: { name: true } },
      courseOffering: {
        include: {
          room: { select: { name: true } },
          subject: { include: { gradeLevel: true } },
          tutor: { include: { user: true } },
        },
      },
    },
    orderBy: { startTime: "asc" },
  });
}

export async function getWeekSessions(studentId: string, weekOffset = 0) {
  const from = startOfWeek(weekOffset);
  return prisma.classSession.findMany({
    where: {
      date: { gte: from, lt: addDays(from, 7) },
      courseOffering: {
        enrolments: { some: { studentId, status: "ACTIVE" } },
      },
    },
    include: {
      room: { select: { name: true } },
      courseOffering: {
        include: {
          room: { select: { name: true } },
          subject: { include: { gradeLevel: true } },
          tutor: { include: { user: true } },
        },
      },
      replacementForSession: true,
      attendance: { where: { studentId }, select: { status: true } },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
}

export async function getUpcomingSessionsForStudent(studentId: string) {
  const today = startOfToday();
  const nowMinutes = minutesNowAtCenter();
  const sessions = await prisma.classSession.findMany({
    where: {
      date: { gte: today },
      status: "SCHEDULED",
      courseOffering: { enrolments: { some: { studentId, status: "ACTIVE" } } },
    },
    include: {
      room: { select: { name: true } },
      courseOffering: {
        include: { room: { select: { name: true } }, subject: { include: { gradeLevel: true } } },
      },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take: 60,
  });
  return sessions.filter(
    (session) => session.date.getTime() > today.getTime() || nowMinutes < session.startTime,
  );
}

export async function getMissedSessionsForStudent(studentId: string) {
  const today = startOfToday();
  const nowMinutes = minutesNowAtCenter();
  const sessions = await prisma.classSession.findMany({
    where: {
      date: { lte: today },
      status: "SCHEDULED",
      courseOffering: { enrolments: { some: { studentId, status: "ACTIVE" } } },
    },
    include: {
      room: { select: { name: true } },
      courseOffering: {
        include: { room: { select: { name: true } }, subject: { include: { gradeLevel: true } } },
      },
      attendance: { where: { studentId }, select: { status: true } },
      sessionReplacementDetailOriginalSessions: {
        where: { approvalRequest: { status: { in: ["PENDING", "APPROVED"] } } },
        select: { approvalRequestId: true },
      },
    },
    orderBy: [{ date: "desc" }, { startTime: "desc" }],
    take: 60,
  });

  return sessions.filter((session) => {
    const alreadyEnded =
      session.date.getTime() < today.getTime() || nowMinutes >= session.endTime;
    if (!alreadyEnded) return false;
    const mark = session.attendance[0]?.status;
    if (mark === "PRESENT" || mark === "LATE" || mark === "EXCUSED") return false;
    return session.sessionReplacementDetailOriginalSessions.length === 0;
  });
}

export async function getHomeworkForStudent(studentId: string) {
  const homework = await prisma.homework.findMany({
    where: {
      courseOffering: { enrolments: { some: { studentId, status: "ACTIVE" } } },
      OR: [{ postAt: null }, { postAt: { lte: new Date() } }],
    },
    include: {
      courseOffering: { include: { subject: { include: { gradeLevel: true } } } },
      submissions: { where: { studentId } },
    },
    orderBy: { dueDate: "asc" },
  });

  return homework.filter((item) => !isClassworkArchived(item.dueDate, item.closesAt));
}

export async function getAttendanceForStudent(studentId: string) {
  return prisma.attendance.findMany({
    where: { studentId },
    include: {
      classSession: {
        include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } },
      },
    },
    orderBy: { classSession: { date: "desc" } },
  });
}

export async function getInvoicesForStudent(studentId: string) {
  const invoices = await prisma.invoice.findMany({
    where: { studentId },
    orderBy: { period: { code: "desc" } },
    include: {
      lines: { select: { id: true, description: true, lineTotal: true } },
      period: { select: { code: true } },
    },
  });
  return invoices.map((invoice) => ({ ...invoice, period: invoice.period.code }));
}

export async function getTestResultsForStudent(studentId: string) {
  const results = await prisma.testResult.findMany({
    where: { studentId },
    include: {
      subject: { include: { gradeLevel: true } },
      approvalRequest: { select: { status: true, reviewNote: true } },
    },
    orderBy: { date: "desc" },
  });
  return results.map(({ approvalRequest, ...result }) => ({
    ...result,
    status: approvalRequest?.status ?? "APPROVED",
    reviewNote: approvalRequest?.reviewNote ?? null,
  }));
}

export async function getEnrolmentOptions(studentId: string) {
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { id: studentId },
    select: { gradeLevelId: true, gradeLevel: { select: { label: true } } },
  });

  const [offerings, enrolments] = await Promise.all([
    prisma.courseOffering.findMany({
      where: { deletedAt: null, subject: { gradeLevelId: student.gradeLevelId } },
      include: {
        subject: { include: { gradeLevel: true } },
        tutor: { include: { user: true } },
        _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    prisma.enrolment.findMany({ where: { studentId, status: "ACTIVE" } }),
  ]);

  return {
    offerings,
    enrolledIds: new Set(enrolments.map((row) => row.courseOfferingId)),
    pendingDropByOfferingId: new Map(
      enrolments
        .filter((row) => row.pendingDropAt)
        .map((row) => [row.courseOfferingId, row.pendingDropAt as Date]),
    ),
    gradeLevelId: student.gradeLevelId,
    gradeLabel: student.gradeLevel.label,
  };
}

export async function getSubjectsForStudent(studentId: string) {
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { id: studentId },
    select: { gradeLevelId: true, gradeLevel: { select: { label: true } } },
  });

  const [subjects, enrolments] = await Promise.all([
    prisma.subject.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        gradeLevelId: student.gradeLevelId,
        offerings: { some: { deletedAt: null } },
      },
      select: {
        id: true,
        name: true,
        code: true,
        description: true,
        offerings: {
          where: { deletedAt: null },
          select: {
            id: true,
            capacity: true,
            _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.enrolment.findMany({
      where: { studentId, status: "ACTIVE" },
      select: { courseOfferingId: true },
    }),
  ]);

  const enrolledOfferings = new Set(
    enrolments.map((row) => row.courseOfferingId),
  );

  return {
    gradeLabel: student.gradeLevel.label,
    subjects: subjects.map((subject) => ({
      id: subject.id,
      name: subject.name,
      code: subject.code,
      description: subject.description,
      classCount: subject.offerings.length,
      seatsLeft: subject.offerings.reduce(
        (sum, offering) =>
          sum + Math.max(0, offering.capacity - offering._count.enrolments),
        0,
      ),
      enrolled: subject.offerings.some((offering) =>
        enrolledOfferings.has(offering.id),
      ),
    })),
  };
}

export async function getSubjectDetail(studentId: string, subjectId: string) {
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { id: studentId },
    select: { gradeLevelId: true, gradeLevel: { select: { label: true } } },
  });

  const subject = await prisma.subject.findFirst({
    where: {
      id: subjectId,
      deletedAt: null,
      gradeLevelId: student.gradeLevelId,
    },
    select: {
      id: true,
      name: true,
      code: true,
      description: true,
      syllabusTopics: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { title: true },
      },
      gradeLevel: { select: { label: true } },
      offerings: {
        where: { deletedAt: null },
        select: {
          id: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          room: { select: { name: true } },
          capacity: true,
          feePerTerm: true,
          tutor: {
            select: {
              id: true,
              user: { select: { name: true } },
            },
          },
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      },
    },
  });
  if (!subject) return null;

  const [enrolments, clashes] = await Promise.all([
    prisma.enrolment.findMany({
      where: { studentId, status: "ACTIVE" },
      select: { courseOfferingId: true },
    }),
    prisma.enrolment.findMany({
      where: { studentId, status: "ACTIVE" },
      select: {
        courseOffering: {
          select: {
            dayOfWeek: true,
            startTime: true,
            endTime: true,
            subject: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  const enrolledIds = new Set(enrolments.map((row) => row.courseOfferingId));

  const enrolledElsewhereId =
    subject.offerings.find((offering) => enrolledIds.has(offering.id))?.id ?? null;

  const pendingChangeRequest = enrolledElsewhereId
    ? Boolean(
        await prisma.classChangeDetail.findFirst({
          where: {
            studentId,
            fromCourseOfferingId: enrolledElsewhereId,
            approvalRequest: { status: "PENDING" },
          },
          select: { approvalRequestId: true },
        }),
      )
    : false;

  return {
    id: subject.id,
    name: subject.name,
    code: subject.code,
    description: subject.description,
    syllabus: subject.syllabusTopics.map((topic) => topic.title),
    gradeLabel: subject.gradeLevel.label,
    enrolledElsewhereId,
    pendingChangeRequest,
    existingSchedule: clashes.map(({ courseOffering }) => ({
      dayOfWeek: courseOffering.dayOfWeek,
      startTime: courseOffering.startTime,
      endTime: courseOffering.endTime,
      label: courseOffering.subject.name,
    })),
    slots: subject.offerings.map((offering) => {
      const clash = clashes.find(
        ({ courseOffering: booked }) =>
          booked.dayOfWeek === offering.dayOfWeek &&
          booked.startTime < offering.endTime &&
          booked.endTime > offering.startTime,
      );
      return {
        id: offering.id,
        dayOfWeek: offering.dayOfWeek,
        startTime: offering.startTime,
        endTime: offering.endTime,
        room: offering.room?.name ?? null,
        tutorId: offering.tutor.id,
        tutorName: offering.tutor.user.name,
        feePerTerm: Number(offering.feePerTerm),
        seatsLeft: Math.max(0, offering.capacity - offering._count.enrolments),
        enrolled: enrolledIds.has(offering.id),
        clashesWith: clash ? clash.courseOffering.subject.name : null,
      };
    }),
  };
}

export type SubjectSlot = NonNullable<
  Awaited<ReturnType<typeof getSubjectDetail>>
>["slots"][number];

export async function getTransportForStudent(studentId: string) {
  const [reservation, rawRoutes] = await Promise.all([
    prisma.transportReservation.findFirst({
      where: { studentId, status: "ACTIVE" },
      include: {
        route: { include: { driver: { include: { user: true } } } },
        logs: { orderBy: { timestamp: "desc" }, take: 4 },
      },
    }),
    prisma.transportRoute.findMany({
      include: {
        driver: { include: { user: true } },
        _count: { select: { reservations: { where: { status: "ACTIVE" } } } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const driverIds = [
    ...new Set(
      [reservation?.route.driver?.id, ...rawRoutes.map((route) => route.driver?.id)].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  ];
  const vehiclesByDriverId = await getCurrentVehiclesByDriverId(driverIds);
  const withVehicleSeats = <T extends { driver: { id: string } | null }>(route: T) => ({
    ...route,
    driver: route.driver ? { ...route.driver, vehicleSeats: vehiclesByDriverId.get(route.driver.id)?.seats ?? 0 } : null,
  });

  const routes = rawRoutes.map(withVehicleSeats);
  const reservationWithSeats = reservation
    ? { ...reservation, route: withVehicleSeats(reservation.route) }
    : reservation;

  let lastPing: {
    lat: number;
    lng: number;
    timestamp: Date;
    minutesAgo: number;
  } | null = null;
  if (reservation?.route.driverId) {
    const ping = await prisma.driverLocationPing.findFirst({
      where: { driverId: reservation.route.driverId },
      orderBy: { timestamp: "desc" },
    });
    if (ping) {
      lastPing = {
        lat: ping.lat,
        lng: ping.lng,
        timestamp: ping.timestamp,
        minutesAgo: (Date.now() - ping.timestamp.getTime()) / 60_000,
      };
    }
  }

  let driverOnLeaveToday = false;
  if (reservation?.route.driver) {
    const today = startOfToday();
    const leave = await prisma.leaveRequestDetail.findFirst({
      where: {
        dateFrom: { lte: today },
        dateTo: { gte: today },
        approvalRequest: {
          requesterId: reservation.route.driver.user.id,
          requesterRole: "DRIVER",
          status: "APPROVED",
        },
      },
    });
    driverOnLeaveToday = leave !== null;
  }

  return { reservation: reservationWithSeats, routes, lastPing, driverOnLeaveToday };
}

export async function getAttendanceRate(studentId: string) {
  const rows = await prisma.attendance.groupBy({
    by: ["status"],
    where: { studentId },
    _count: true,
  });
  const total = rows.reduce((sum, row) => sum + row._count, 0);
  if (total === 0) return null;
  const attended = rows
    .filter((row) => row.status === "PRESENT" || row.status === "LATE")
    .reduce((sum, row) => sum + row._count, 0);
  return Math.round((attended / total) * 100);
}

export interface MakeupSession {
  sessionId: string;
  date: Date;
  startTime: number;
  endTime: number;
  room: string | null;
  seatsLeft: number;
  tutorName: string;
  ownTutor: boolean;
}

async function findMakeupCandidates(
  studentId: string,
  sessionId: string,
  subjectId: string,
  excludeOfferingId: string,
  tutorId: string | undefined,
  windowEnd: Date,
  ownSchedule: { date: Date; startTime: number; endTime: number }[],
): Promise<MakeupSession[]> {
  const candidateSessions = await prisma.classSession.findMany({
    where: {
      id: { not: sessionId },
      status: "SCHEDULED",
      date: { gt: startOfToday(), lt: windowEnd },
      courseOffering: {
        subjectId,
        tutorId,
        id: { not: excludeOfferingId },
      },
    },
    select: {
      id: true,
      date: true,
      startTime: true,
      endTime: true,
      room: { select: { name: true } },
      courseOffering: {
        select: {
          tutorId: true,
          room: { select: { name: true } },
          capacity: true,
          tutor: { select: { user: { select: { name: true } } } },
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
      },
    },
  });
  if (candidateSessions.length === 0) return [];

  const approvedCounts = await prisma.sessionReplacementDetail.groupBy({
    by: ["substituteSessionId"],
    where: {
      substituteSessionId: { in: candidateSessions.map((row) => row.id) },
      approvalRequest: { status: "APPROVED" },
    },
    _count: true,
  });
  const approvedBySession = new Map(
    approvedCounts.map((row) => [row.substituteSessionId, row._count]),
  );

  function clashesWithOwnSchedule(date: Date, startTime: number, endTime: number): boolean {
    return ownSchedule.some(
      (busy) =>
        busy.date.getTime() === date.getTime() &&
        busy.startTime < endTime &&
        startTime < busy.endTime,
    );
  }

  return candidateSessions
    .filter((row) => !clashesWithOwnSchedule(row.date, row.startTime, row.endTime))
    .map((row) => {
      const taken = row.courseOffering._count.enrolments + (approvedBySession.get(row.id) ?? 0);
      return {
        sessionId: row.id,
        date: row.date,
        startTime: row.startTime,
        endTime: row.endTime,
        room: row.room?.name ?? row.courseOffering.room?.name ?? null,
        seatsLeft: row.courseOffering.capacity - taken,
        tutorName: row.courseOffering.tutor.user.name,
        ownTutor: row.courseOffering.tutorId === tutorId,
      };
    })
    .filter((row) => row.seatsLeft > 0);
}

export async function getReschedulableSession(
  studentId: string,
  sessionId: string,
) {
  const session = await prisma.classSession.findFirst({
    where: {
      id: sessionId,
      status: "SCHEDULED",
      courseOffering: {
        enrolments: { some: { studentId, status: "ACTIVE" } },
      },
    },
    select: {
      id: true,
      date: true,
      startTime: true,
      endTime: true,
      courseOffering: {
        select: {
          id: true,
          tutorId: true,
          subjectId: true,
          subject: { select: { name: true } },
          tutor: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });
  if (!session) return null;

  const offering = session.courseOffering;
  const windowEnd = addDays(session.date, 29);
  const nearTermEnd = addDays(session.date, 14);

  const ownSchedule = await prisma.classSession.findMany({
    where: {
      id: { not: sessionId },
      status: "SCHEDULED",
      date: { gt: startOfToday(), lt: windowEnd },
      courseOffering: { enrolments: { some: { studentId, status: "ACTIVE" } } },
    },
    select: { date: true, startTime: true, endTime: true },
  });

  const ownTutorSlots = await findMakeupCandidates(
    studentId,
    sessionId,
    offering.subjectId,
    offering.id,
    offering.tutorId,
    windowEnd,
    ownSchedule,
  );

  const hasNearTermOwnTutorSlot = ownTutorSlots.some((slot) => slot.date < nearTermEnd);

  let slots = ownTutorSlots;
  let crossTutorOffered = false;
  if (!hasNearTermOwnTutorSlot) {
    const crossTutorSlots = await findMakeupCandidates(
      studentId,
      sessionId,
      offering.subjectId,
      offering.id,
      undefined,
      windowEnd,
      ownSchedule,
    );
    const bySessionId = new Map(ownTutorSlots.map((slot) => [slot.sessionId, slot]));
    for (const slot of crossTutorSlots) bySessionId.set(slot.sessionId, slot);
    slots = [...bySessionId.values()];
    crossTutorOffered = slots.some((slot) => !slot.ownTutor);
  }
  slots.sort((a, b) => a.date.getTime() - b.date.getTime() || a.startTime - b.startTime);

  return {
    session: {
      id: session.id,
      date: session.date,
      startTime: session.startTime,
      endTime: session.endTime,
      subjectName: offering.subject.name,
      tutorName: offering.tutor.user.name,
    },
    slots,
    crossTutorOffered,
  };
}

export async function getPendingInvitesForStudent(studentId: string) {
  const rows = await prisma.enrolment.findMany({
    where: { studentId, status: "INVITED" },
    select: {
      courseOfferingId: true,
      courseOffering: {
        select: {
          name: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
          tutor: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });
  return rows.map((row) => ({
    courseOfferingId: row.courseOfferingId,
    name: row.courseOffering.name,
    subjectName: row.courseOffering.subject.name,
    gradeLevel: row.courseOffering.subject.gradeLevel.label,
    tutorName: row.courseOffering.tutor.user.name,
    dayOfWeek: row.courseOffering.dayOfWeek,
    startTime: row.courseOffering.startTime,
    endTime: row.courseOffering.endTime,
  }));
}

export async function getClassesForStudent(
  studentId: string,
  status: "active" | "archived" = "active",
) {
  const rows = await prisma.enrolment.findMany({
    where: {
      studentId,
      status: "ACTIVE",
      courseOffering:
        status === "archived"
          ? { archivedAt: { not: null }, archivedVisibleToStudents: true }
          : { archivedAt: null },
    },
    select: {
      courseOfferingId: true,
      position: true,
      courseOffering: {
        select: {
          name: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          room: { select: { name: true } },
          subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
          tutor: { select: { user: { select: { name: true } } } },
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
      },
    },
    orderBy: [
      { position: "asc" },
      { courseOffering: { dayOfWeek: "asc" } },
      { courseOffering: { startTime: "asc" } },
    ],
  });

  return rows.map((row) => ({
    courseOfferingId: row.courseOfferingId,
    name: row.courseOffering.name,
    subjectName: row.courseOffering.subject.name,
    gradeLevel: row.courseOffering.subject.gradeLevel.label,
    tutorName: row.courseOffering.tutor.user.name,
    dayOfWeek: row.courseOffering.dayOfWeek,
    startTime: row.courseOffering.startTime,
    endTime: row.courseOffering.endTime,
    room: row.courseOffering.room?.name ?? null,
    classmateCount: row.courseOffering._count.enrolments,
  }));
}

export async function getClassOverviewForStudent(
  studentId: string,
  courseOfferingId: string,
) {
  const enrolment = await prisma.enrolment.findFirst({
    where: { studentId, status: "ACTIVE", courseOfferingId },
    select: {
      courseOffering: {
        select: {
          id: true,
          name: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          room: { select: { name: true } },
          subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
          tutor: { select: { user: { select: { name: true } } } },
          showClassmatesToStudents: true,
          examSubmissionEnabled: true,
          examSubmissionTitle: true,
        },
      },
    },
  });
  if (!enrolment) return null;

  const offering = enrolment.courseOffering;
  return {
    courseOfferingId: offering.id,
    name: offering.name,
    subjectName: offering.subject.name,
    gradeLevel: offering.subject.gradeLevel.label,
    tutorName: offering.tutor.user.name,
    dayOfWeek: offering.dayOfWeek,
    startTime: offering.startTime,
    endTime: offering.endTime,
    room: offering.room?.name ?? null,
    showClassmatesToStudents: offering.showClassmatesToStudents,
    examSubmissionEnabled: offering.examSubmissionEnabled,
    examSubmissionTitle: offering.examSubmissionTitle,
  };
}

export async function getClassStreamForStudent(
  courseOfferingId: string,
  viewerUserId: string,
  viewerIsTutor = false,
) {
  const now = new Date();
  const posts = await prisma.classPost.findMany({
    where: {
      courseOfferingId,
      ...(viewerIsTutor
        ? {}
        : {
            isDraft: false,
            archivedAt: null,
            OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
            AND: [{ OR: [{ autoArchiveAt: null }, { autoArchiveAt: { gt: now } }] }],
          }),
    },
    select: {
      id: true,
      body: true,
      createdAt: true,
      editedAt: true,
      scheduledAt: true,
      isDraft: true,
      archivedAt: true,
      autoArchiveAt: true,
      pinned: true,
      author: { select: { name: true } },
    },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
  });

  const postIds = posts.map((post) => post.id);

  const [comments, postReactions, personalPins, postFiles] = await Promise.all([
    prisma.comment.findMany({
      where: {
        ownerType: CommentOwner.CLASS_POST,
        ownerId: { in: postIds },
        ...(viewerIsTutor ? {} : { deletedAt: null }),
      },
      select: {
        id: true,
        ownerId: true,
        body: true,
        createdAt: true,
        authorId: true,
        author: { select: { name: true } },
        deletedAt: true,
        deletedBy: { select: { name: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.reaction.findMany({
      where: { ownerType: ReactionOwner.CLASS_POST, ownerId: { in: postIds } },
      select: { ownerId: true, emoji: true, userId: true },
    }),
    prisma.pin.findMany({
      where: { ownerType: PinOwner.CLASS_POST, ownerId: { in: postIds }, userId: viewerUserId },
      select: { ownerId: true },
    }),
    attachmentsByOwner(AttachmentOwner.CLASS_POST, postIds),
  ]);

  const commentIds = comments.map((comment) => comment.id);
  const [commentReactions, commentFiles] = await Promise.all([
    prisma.reaction.findMany({
      where: { ownerType: ReactionOwner.COMMENT, ownerId: { in: commentIds } },
      select: { ownerId: true, emoji: true, userId: true },
    }),
    attachmentsByOwner(AttachmentOwner.COMMENT, commentIds),
  ]);

  const commentsByPost = new Map<string, typeof comments>();
  for (const comment of comments) {
    const list = commentsByPost.get(comment.ownerId) ?? [];
    list.push(comment);
    commentsByPost.set(comment.ownerId, list);
  }
  const reactionsByPost = new Map<string, typeof postReactions>();
  for (const reaction of postReactions) {
    const list = reactionsByPost.get(reaction.ownerId) ?? [];
    list.push(reaction);
    reactionsByPost.set(reaction.ownerId, list);
  }
  const reactionsByComment = new Map<string, typeof commentReactions>();
  for (const reaction of commentReactions) {
    const list = reactionsByComment.get(reaction.ownerId) ?? [];
    list.push(reaction);
    reactionsByComment.set(reaction.ownerId, list);
  }
  const pinnedPostIds = new Set(personalPins.map((pin) => pin.ownerId));

  const mapped = posts.map((post) => ({
    id: post.id,
    body: post.body,
    attachments: postFiles.get(post.id) ?? [],
    createdAt: post.createdAt,
    editedAt: post.editedAt,
    scheduledAt: post.scheduledAt,
    isDraft: post.isDraft,
    archivedAt: post.archivedAt,
    autoArchiveAt: post.autoArchiveAt,
    pinned: post.pinned,
    personallyPinned: pinnedPostIds.has(post.id),
    authorName: post.author.name,
    comments: (commentsByPost.get(post.id) ?? []).map((comment) => {
      const files = commentFiles.get(comment.id) ?? [];
      return {
        id: comment.id,
        body: comment.body,
        attachmentUrl: files[0]?.url ?? null,
        createdAt: comment.createdAt,
        authorId: comment.authorId,
        authorName: comment.author.name,
        deleted: comment.deletedAt != null,
        deletedByName: comment.deletedBy?.name ?? null,
        ...tallyReactions(reactionsByComment.get(comment.id) ?? [], viewerUserId),
      };
    }),
    ...tallyReactions(reactionsByPost.get(post.id) ?? [], viewerUserId),
  }));

  return mapped.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.personallyPinned !== b.personallyPinned) return a.personallyPinned ? -1 : 1;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
}

export type ClassStreamPost = Awaited<
  ReturnType<typeof getClassStreamForStudent>
>[number];

export async function getClassworkForStudent(
  courseOfferingId: string,
  studentId: string,
) {
  const now = new Date();
  const [homework, quizzes] = await Promise.all([
    prisma.homework.findMany({
      where: {
        courseOfferingId,
        OR: [{ postAt: null }, { postAt: { lte: now } }],
      },
      select: {
        id: true,
        title: true,
        description: true,
        dueDate: true,
        closesAt: true,
        maxScore: true,
        allowResubmit: true,
        submissions: { where: { studentId } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.quiz.findMany({
      where: {
        courseOfferingId,
        OR: [{ postAt: null }, { postAt: { lte: now } }],
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        closesAt: true,
        questions: true,
        submissions: { where: { studentId } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const quizzesWithCount = quizzes.map(({ questions, ...quiz }) => ({
    ...quiz,
    questionCount: Array.isArray(questions) ? questions.length : 0,
  }));

  const [submissionFiles, liveQuizzes] = await Promise.all([
    attachmentsByOwner(
      AttachmentOwner.HOMEWORK_SUBMISSION,
      homework.flatMap((item) => item.submissions.map((sub) => sub.id)),
    ),
    getLiveQuizzesForStudentClasswork(courseOfferingId, studentId),
  ]);
  const homeworkWithAttachments = homework.map((item) => ({
    ...item,
    submissions: item.submissions.map((sub) => ({
      ...sub,
      attachments: submissionFiles.get(sub.id) ?? [],
    })),
  }));

  return {
    homework: homeworkWithAttachments.filter((item) => !isClassworkArchived(item.dueDate, item.closesAt)),
    quizzes: quizzesWithCount.filter((item) => !isClassworkArchived(item.dueDate, item.closesAt)),
    liveQuizzes,
  };
}

export async function getQuizForStudent(quizId: string, studentId: string) {
  const quiz = await prisma.quiz.findFirst({
    where: {
      id: quizId,
      courseOffering: {
        enrolments: { some: { studentId, status: "ACTIVE" } },
      },
      OR: [{ postAt: null }, { postAt: { lte: new Date() } }],
    },
    select: {
      id: true,
      title: true,
      instructions: true,
      dueDate: true,
      closesAt: true,
      durationMinutes: true,
      showResultsToStudent: true,
      showRankingToStudent: true,
      allowRetake: true,
      randomizeQuestions: true,
      questions: true,
      courseOfferingId: true,
      courseOffering: { select: { subject: { select: { name: true } } } },
      submissions: { where: { studentId } },
    },
  });
  if (!quiz) return null;

  const rawSubmission = quiz.submissions[0] ?? null;
  const submission = rawSubmission
    ? {
        ...rawSubmission,
        comments: (await getQuizSubmissionCommentThread(rawSubmission.id)).map(
          (comment) => ({ ...comment, author: { name: comment.authorName } }),
        ),
      }
    : null;
  const revealAnswers = submission !== null && quiz.showResultsToStudent;

  let ranking: { rank: number; total: number } | null = null;
  if (revealAnswers && quiz.showRankingToStudent) {
    const allScores = await prisma.quizSubmission.findMany({
      where: { quizId },
      select: { score: true },
      orderBy: { score: "desc" },
    });
    const myScore = submission!.score ?? 0;
    const rank = allScores.filter((s) => (s.score ?? 0) > myScore).length + 1;
    ranking = { rank, total: allScores.length };
  }

  let questions = (quiz.questions as unknown as QuizQuestion[]).map(
    (question): QuizQuestion =>
      revealAnswers
        ? question
        : {
            id: question.id,
            type: question.type,
            prompt: question.prompt,
            options: question.options,
            minLength: question.minLength,
            maxLength: question.maxLength,
          },
  );
  if (quiz.randomizeQuestions) {
    questions = seededShuffle(questions, `${quiz.id}:${studentId}`);
  }

  return {
    id: quiz.id,
    title: quiz.title,
    instructions: quiz.instructions,
    dueDate: quiz.dueDate,
    closesAt: quiz.closesAt,
    durationMinutes: quiz.durationMinutes,
    showResultsToStudent: quiz.showResultsToStudent,
    allowRetake: quiz.allowRetake,
    courseOfferingId: quiz.courseOfferingId,
    subjectName: quiz.courseOffering.subject.name,
    questions,
    submission,
    ranking,
  };
}

export async function getHomeworkDetailForStudent(
  courseOfferingId: string,
  homeworkId: string,
  studentId: string,
) {
  const homework = await prisma.homework.findFirst({
    where: {
      id: homeworkId,
      courseOfferingId,
      OR: [{ postAt: null }, { postAt: { lte: new Date() } }],
    },
    select: {
      id: true,
      title: true,
      description: true,
      dueDate: true,
      maxScore: true,
      allowResubmit: true,
      closesAt: true,
      submissions: { where: { studentId } },
    },
  });
  if (!homework) return null;

  const [materials, submissionFiles, comments] = await Promise.all([
    attachmentsFor(AttachmentOwner.HOMEWORK, homework.id),
    attachmentsByOwner(
      AttachmentOwner.HOMEWORK_SUBMISSION,
      homework.submissions.map((submission) => submission.id),
    ),
    getHomeworkCommentThread(homework.id, studentId),
  ]);

  return {
    ...homework,
    materials,
    submissions: homework.submissions.map((submission) => ({
      ...submission,
      attachments: submissionFiles.get(submission.id) ?? [],
    })),
    comments,
  };
}

export type HomeworkDetail = NonNullable<
  Awaited<ReturnType<typeof getHomeworkDetailForStudent>>
>;

export async function getClassMaterialsForStudent(courseOfferingId: string) {
  const materials = await prisma.attachment.findMany({
    where: { ownerType: "COURSE_OFFERING", ownerId: courseOfferingId, deletedAt: null },
    orderBy: { uploadedAt: "desc" },
  });
  return materials.map((material) => ({
    id: material.id,
    courseOfferingId: material.ownerId,
    title: material.title ?? "",
    fileUrl: material.url,
    uploadedAt: material.uploadedAt,
  }));
}

export async function getClassmatesForStudent(
  courseOfferingId: string,
  excludeStudentId: string,
) {
  const rows = await prisma.enrolment.findMany({
    where: {
      courseOfferingId,
      status: "ACTIVE",
      studentId: { not: excludeStudentId },
    },
    select: { student: { select: { user: { select: { name: true } } } } },
    orderBy: { student: { user: { name: "asc" } } },
  });
  return rows.map((row) => row.student.user.name);
}

export async function getClassAttendanceForStudent(
  courseOfferingId: string,
  studentId: string,
) {
  return prisma.attendance.findMany({
    where: { studentId, classSession: { courseOfferingId } },
    select: {
      id: true,
      status: true,
      note: true,
      markedAt: true,
      classSession: { select: { date: true } },
    },
    orderBy: { classSession: { date: "desc" } },
  });
}

export async function getTodaysCheckInSession(
  courseOfferingId: string,
  studentId: string,
) {
  const today = startOfToday();

  const session = await prisma.classSession.findFirst({
    where: {
      courseOfferingId,
      date: today,
      status: "SCHEDULED",
      courseOffering: { allowSelfCheckIn: true },
    },
    select: { id: true, startTime: true, endTime: true },
  });
  if (!session) return null;

  const existing = await prisma.attendance.findUnique({
    where: { classSessionId_studentId: { classSessionId: session.id, studentId } },
    select: { id: true },
  });
  if (existing) return null;

  return session;
}
