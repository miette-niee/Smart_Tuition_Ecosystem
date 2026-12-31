import { branchPrisma } from "./branch-db.mjs";

let prisma;

async function connect(base) {
  if (prisma) return;
  const resolved = await branchPrisma(base);
  prisma = resolved.prisma;
  console.log(`fixtures from ${resolved.source}`);
}

async function userIdFor(email) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) throw new Error(`No seeded user for ${email}`);
  return user.id;
}

async function tutorOfferings(userId) {
  return prisma.courseOffering.findMany({
    where: { deletedAt: null, tutor: { userId } },
    select: { id: true },
  });
}

async function studentOfferings(userId) {
  const rows = await prisma.enrolment.findMany({
    where: { status: "ACTIVE", student: { userId } },
    select: { courseOfferingId: true },
  });
  return rows.map((row) => ({ id: row.courseOfferingId }));
}

async function offeringsFor(role, userId) {
  if (role === "tutor") return tutorOfferings(userId);
  if (role === "student") return studentOfferings(userId);
  if (role === "parent") {
    const rows = await prisma.enrolment.findMany({
      where: { status: "ACTIVE", student: { guardians: { some: { parent: { userId } } } } },
      select: { courseOfferingId: true },
    });
    return rows.map((row) => ({ id: row.courseOfferingId }));
  }
  return prisma.courseOffering.findMany({ where: { deletedAt: null }, select: { id: true }, take: 5 });
}

async function firstOutside(model, ids, where = {}) {
  return prisma[model].findFirst({
    where: { ...where, id: { notIn: ids.length ? ids : ["00000000-0000-0000-0000-000000000000"] } },
    select: { id: true },
  });
}

async function gradedPair(myOfferingIds, onlyStudentIds) {
  if (myOfferingIds.length === 0) return {};
  const studentScope = onlyStudentIds?.length ? { studentId: { in: onlyStudentIds } } : {};
  const submission = await prisma.homeworkSubmission.findFirst({
    where: { ...studentScope, homework: { courseOfferingId: { in: myOfferingIds } } },
    select: { studentId: true, homeworkId: true, homework: { select: { courseOfferingId: true } } },
  });
  if (!submission) return {};
  const quizSubmission = await prisma.quizSubmission.findFirst({
    where: {
      studentId: submission.studentId,
      quiz: { courseOfferingId: submission.homework.courseOfferingId },
    },
    select: { quizId: true },
  });
  const gradedElsewhere = await prisma.quizSubmission.findFirst({
    where: { ...studentScope, quiz: { courseOfferingId: { in: myOfferingIds } } },
    select: { quizId: true, studentId: true },
  });
  const anyQuiz =
    quizSubmission ??
    (await prisma.quiz.findFirst({
      where: { courseOfferingId: submission.homework.courseOfferingId },
      select: { id: true },
    }).then((q) => (q ? { quizId: q.id } : null)));
  return {
    studentId: submission.studentId,
    homeworkId: submission.homeworkId,
    quizId: anyQuiz?.quizId ?? null,
    gradedQuizId: quizSubmission?.quizId ?? gradedElsewhere?.quizId ?? null,
    gradedStudentId: quizSubmission ? submission.studentId : (gradedElsewhere?.studentId ?? null),
    courseOfferingId: submission.homework.courseOfferingId,
  };
}

async function publishedLesson() {
  const lesson = await prisma.programmeLesson.findFirst({
    where: { status: "PUBLISHED" },
    select: { id: true, module: { select: { level: { select: { programmeId: true } } } } },
  });
  if (!lesson) return {};
  return { lessonId: lesson.id, programmeId: lesson.module.level.programmeId };
}

async function reschedulableSession(myOfferingIds) {
  if (myOfferingIds.length === 0) return null;
  return prisma.classSession.findFirst({
    where: { courseOfferingId: { in: myOfferingIds }, date: { gt: new Date() } },
    select: { id: true },
    orderBy: { date: "asc" },
  });
}

async function liveSessionIn(myOfferingIds) {
  if (myOfferingIds.length === 0) return null;
  return prisma.liveQuizSession.findFirst({
    where: { liveQuiz: { courseOfferingId: { in: myOfferingIds } } },
    select: { id: true },
  });
}

export async function fixturesFor(role, email, base) {
  await connect(base);
  const userId = await userIdFor(email);
  const mine = await offeringsFor(role, userId);
  const myOfferingIds = mine.map((o) => o.id);
  const myOfferingId = myOfferingIds[0] ?? null;

  const otherOffering = await firstOutside("courseOffering", myOfferingIds, { deletedAt: null });

  const [
    myHomework, otherHomework,
    myQuiz, otherQuiz,
    myLiveQuiz, otherLiveQuiz,
    myLeave, otherLeave,
  ] = await Promise.all([
    myOfferingId
      ? prisma.homework.findFirst({ where: { courseOfferingId: { in: myOfferingIds } }, select: { id: true } })
      : null,
    prisma.homework.findFirst({
      where: { courseOfferingId: { notIn: myOfferingIds.length ? myOfferingIds : ["x"] } },
      select: { id: true },
    }).catch(() => null),
    myOfferingId
      ? prisma.quiz.findFirst({ where: { courseOfferingId: { in: myOfferingIds } }, select: { id: true } })
      : null,
    prisma.quiz.findFirst({
      where: { courseOfferingId: { notIn: myOfferingIds.length ? myOfferingIds : ["x"] } },
      select: { id: true },
    }).catch(() => null),
    myOfferingId
      ? prisma.liveQuiz.findFirst({ where: { courseOfferingId: { in: myOfferingIds } }, select: { id: true } })
      : null,
    prisma.liveQuiz.findFirst({
      where: { courseOfferingId: { notIn: myOfferingIds.length ? myOfferingIds : ["x"] } },
      select: { id: true },
    }).catch(() => null),
    prisma.approvalRequest.findFirst({ where: { requestKind: "LEAVE", requesterId: userId }, select: { id: true } }),
    prisma.approvalRequest.findFirst({
      where: { requestKind: "LEAVE", requesterId: { not: userId } },
      select: { id: true },
    }),
  ]);

  const myStudents = await prisma.studentProfile.findMany({
    where:
      role === "tutor"
        ? { enrolments: { some: { status: "ACTIVE", courseOfferingId: { in: myOfferingIds } } } }
        : role === "parent"
          ? { guardians: { some: { parent: { userId } } } }
          : role === "student"
            ? { userId }
            : {},
    select: { id: true },
    take: 5,
  });
  const myStudentIds = myStudents.map((s) => s.id);
  const otherStudent = await firstOutside("studentProfile", myStudentIds);

  const [session, otherSession, invoice, otherInvoice, reservation, route, page_, programme, lesson, subject, payslip, subjectRequest] =
    await Promise.all([
      myOfferingId
        ? prisma.classSession.findFirst({ where: { courseOfferingId: { in: myOfferingIds } }, select: { id: true } })
        : null,
      prisma.classSession.findFirst({
        where: { courseOfferingId: { notIn: myOfferingIds.length ? myOfferingIds : ["x"] } },
        select: { id: true },
      }).catch(() => null),
      prisma.invoice.findFirst({
        where: myStudentIds.length ? { studentId: { in: myStudentIds } } : {},
        select: { id: true },
      }),
      prisma.invoice.findFirst({
        where: myStudentIds.length ? { studentId: { notIn: myStudentIds } } : {},
        select: { id: true },
      }),
      prisma.transportReservation.findFirst({ select: { id: true } }),
      prisma.transportRoute.findFirst({ select: { id: true } }),
      prisma.page.findFirst({ select: { key: true } }),
      prisma.programme.findFirst({ select: { id: true } }),
      prisma.programmeLesson.findFirst({
        select: { id: true, module: { select: { level: { select: { programmeId: true } } } } },
      }),
      prisma.subject.findFirst({ select: { id: true } }),
      prisma.payslip.findFirst({ where: { reference: { not: null } }, select: { reference: true } }),
      prisma.approvalRequest.findFirst({ where: { requestKind: "SUBJECT_TEACHING" }, select: { id: true } }),
    ]);

  const [pair, lessonPair, futureSession, liveSession, tutorUser] = await Promise.all([
    gradedPair(myOfferingIds, role === "parent" || role === "student" ? myStudentIds : null),
    publishedLesson(),
    reschedulableSession(myOfferingIds),
    liveSessionIn(myOfferingIds),
    prisma.user.findFirst({ where: { role: "TUTOR", status: "ACTIVE" }, select: { id: true } }),
  ]);

  const pairedOffering = pair.courseOfferingId ?? myOfferingId;

  const own = {
    courseOfferingId: pairedOffering,
    offeringId: pairedOffering,
    id: pairedOffering,
    homeworkId: pair.homeworkId ?? myHomework?.id ?? null,
    quizId: pair.quizId ?? myQuiz?.id ?? null,
    liveQuizId: myLiveQuiz?.id ?? null,
    studentId: pair.studentId ?? myStudentIds[0] ?? null,
    userId: role === "admin" ? (tutorUser?.id ?? userId) : userId,
    applicationId: myLeave?.id ?? null,
    sessionId: (role === "student" ? (liveSession?.id ?? futureSession?.id) : session?.id) ?? null,
    invoiceId: invoice?.id ?? null,
    reservationId: reservation?.id ?? null,
    routeId: route?.id ?? null,
    key: page_?.key ?? null,
    table: "gradeLevel",
    programmeId: lessonPair.programmeId ?? lesson?.module.level.programmeId ?? programme?.id ?? null,
    lessonId: lessonPair.lessonId ?? lesson?.id ?? null,
    rescheduleSessionId: futureSession?.id ?? null,
    liveSessionId: liveSession?.id ?? null,
    threadId: (
      await prisma.conversationParticipant.findFirst({
        where: { userId, leftAt: null },
        select: { conversationId: true },
      })
    )?.conversationId ?? null,
    subjectId: subject?.id ?? null,
    reference: payslip?.reference ?? null,
    gradedQuizId: pair.gradedQuizId ?? pair.quizId ?? null,
    gradedStudentId: pair.gradedStudentId ?? pair.studentId ?? null,
    requestId: subjectRequest?.id ?? null,
  };

  const foreignFutureSession = await prisma.classSession.findFirst({
    where: {
      courseOfferingId: { notIn: myOfferingIds.length ? myOfferingIds : ["00000000-0000-0000-0000-000000000000"] },
      date: { gt: new Date() },
    },
    select: { id: true },
  });

  const foreignLiveSession = await prisma.liveQuizSession.findFirst({
    where: {
      liveQuiz: {
        courseOfferingId: {
          notIn: myOfferingIds.length ? myOfferingIds : ["00000000-0000-0000-0000-000000000000"],
        },
      },
    },
    select: { id: true },
  });

  const [foreignConversation, foreignStudentName] = await Promise.all([
    prisma.conversation.findFirst({
      where: { conversationParticipants: { none: { userId } } },
      select: { id: true },
    }),
    otherStudent
      ? prisma.studentProfile.findUnique({
          where: { id: otherStudent.id },
          select: { user: { select: { name: true } } },
        })
      : null,
  ]);

  const foreign = {
    ...own,
    rescheduleSessionId: foreignFutureSession?.id ?? null,
    liveSessionId: foreignLiveSession?.id ?? null,
    threadId: foreignConversation?.id ?? null,
    marker: foreignStudentName?.user.name ?? null,
    courseOfferingId: otherOffering?.id ?? null,
    offeringId: otherOffering?.id ?? null,
    id: otherOffering?.id ?? null,
    homeworkId: otherHomework?.id ?? null,
    quizId: otherQuiz?.id ?? null,
    liveQuizId: otherLiveQuiz?.id ?? null,
    studentId: otherStudent?.id ?? null,
    applicationId: otherLeave?.id ?? null,
    sessionId: otherSession?.id ?? null,
    invoiceId: otherInvoice?.id ?? null,
  };

  return { own, foreign };
}

export function fillRoute(pattern, ids) {
  const missing = [];
  const filled = pattern.replace(/\[(?:\.\.\.)?(\w+)\]/g, (_, name) => {
    const value = ids[name];
    if (!value) missing.push(name);
    return value ?? `MISSING-${name}`;
  });
  return missing.length ? { route: null, missing } : { route: filled, missing: [] };
}

export async function closeFixtures() {
  await prisma?.$disconnect();
}
