import { AttachmentOwner, CommentOwner, ConversationKind, ConversationRole, Role, type Prisma } from "@prisma/client";
import {
  attachmentsByOwner,
  attachmentsFor,
} from "@/services/files/attachments";
import { prisma } from "@/models/db/prisma";
import { requireTutorProfile } from "@/middleware/auth/guards";
import { addDays, startOfToday, startOfWeek } from "./common";
import { toSkipTake, type TableParams } from "./table";
import { isAutoGradable, type QuizQuestion } from "@/services/quiz";
import { getHomeworkCommentThread, getQuizSubmissionCommentThread } from "@/services/comments";
import { loadConversationMessages } from "@/services/conversations";
import { getStudentDetail } from "./admin";
import { getLiveQuizzesForClasswork } from "./liveQuiz";

export async function getTutorId(userId: string) {
  return (await requireTutorProfile(userId)).id;
}

export async function getTutorOfferings(
  tutorId: string,
  status: "active" | "archived" = "active",
) {
  return prisma.courseOffering.findMany({
    where: { tutorId, archivedAt: status === "archived" ? { not: null } : null },
    select: {
      id: true,
      name: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      room: { select: { name: true } },
      capacity: true,
      position: true,
      archivedAt: true,
      subject: {
        select: {
          id: true,
          name: true,
          gradeLevel: { select: { id: true, label: true, sortOrder: true } },
        },
      },
      _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
    },
    orderBy:
      status === "archived"
        ? [{ archivedAt: "desc" }]
        : [{ position: "asc" }, { dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}

export type TutorOfferingRow = Awaited<ReturnType<typeof getTutorOfferings>>[number];

export async function getTutorMCApplicationDetail(userId: string, id: string) {
  const detail = await prisma.leaveRequestDetail.findFirst({
    where: { approvalRequestId: id, approvalRequest: { requesterId: userId } },
    select: {
      approvalRequestId: true,
      dateFrom: true,
      dateTo: true,
      dayPart: true,
      daysDeducted: true,
      category: { select: { label: true } },
      leaveType: { select: { label: true } },
      approvalRequest: {
        select: {
          reason: true,
          status: true,
          reviewNote: true,
          reviewedAt: true,
          submittedAt: true,
          autoResolved: true,
          reviewedBy: { select: { name: true } },
        },
      },
    },
  });
  if (!detail) return null;
  return {
    id: detail.approvalRequestId,
    dateFrom: detail.dateFrom,
    dateTo: detail.dateTo,
    dayPart: detail.dayPart,
    category: detail.category,
    leaveType: detail.leaveType,
    reason: detail.approvalRequest.reason,
    status: detail.approvalRequest.status,
    reviewNote: detail.approvalRequest.reviewNote,
    reviewedAt: detail.approvalRequest.reviewedAt,
    createdAt: detail.approvalRequest.submittedAt,
    autoRejected: detail.approvalRequest.autoResolved,
    reviewedBy: detail.approvalRequest.reviewedBy,
    daysDeducted: detail.daysDeducted ? Number(detail.daysDeducted) : null,
  };
}

export async function getUpcomingStudentLeaves(tutorId: string) {
  const today = startOfToday();
  const applications = await prisma.leaveRequestDetail.findMany({
    where: {
      dateTo: { gte: today },
      approvalRequest: { status: "APPROVED" },
      OR: [{ approvalRequest: { requesterRole: Role.STUDENT } }, { onBehalfOfStudentId: { not: null } }],
    },
    select: {
      approvalRequestId: true,
      dateFrom: true,
      dateTo: true,
      dayPart: true,
      onBehalfOfStudentId: true,
      category: { select: { label: true } },
      approvalRequest: {
        select: {
          reason: true,
          requester: { select: { studentProfile: { select: { id: true } } } },
        },
      },
    },
    orderBy: { dateFrom: "asc" },
  });

  const withStudentId = applications
    .map((app) => ({
      app,
      studentId: app.onBehalfOfStudentId ?? app.approvalRequest.requester.studentProfile?.id ?? null,
    }))
    .filter((row): row is { app: (typeof applications)[number]; studentId: string } => row.studentId !== null);
  if (withStudentId.length === 0) return [];

  const studentIds = [...new Set(withStudentId.map((row) => row.studentId))];
  const taughtEnrolments = await prisma.enrolment.findMany({
    where: { studentId: { in: studentIds }, status: "ACTIVE", courseOffering: { tutorId } },
    select: { studentId: true },
  });
  const taughtStudentIds = new Set(taughtEnrolments.map((row) => row.studentId));

  const relevant = withStudentId.filter((row) => taughtStudentIds.has(row.studentId));
  if (relevant.length === 0) return [];

  const students = await prisma.studentProfile.findMany({
    where: { id: { in: [...new Set(relevant.map((row) => row.studentId))] } },
    select: { id: true, user: { select: { name: true } } },
  });
  const nameById = new Map(students.map((student) => [student.id, student.user.name]));

  return relevant.map(({ app, studentId }) => ({
    id: app.approvalRequestId,
    studentId,
    studentName: nameById.get(studentId) ?? "Unknown",
    dateFrom: app.dateFrom,
    dateTo: app.dateTo,
    dayPart: app.dayPart,
    reason: app.approvalRequest.reason,
    categoryLabel: app.category?.label ?? null,
  }));
}

export async function getTutorWeekSessions(tutorId: string, weekOffset = 0) {
  const from = startOfWeek(weekOffset);
  return prisma.classSession.findMany({
    where: {
      date: { gte: from, lt: addDays(from, 7) },
      courseOffering: { tutorId, archivedAt: null },
    },
    include: {
      room: { select: { name: true } },
      courseOffering: {
        include: {
          room: { select: { name: true } },
          subject: { include: { gradeLevel: true } },
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
      },
      _count: { select: { attendance: true } },
      replacedBy: { select: { id: true } },
      replacementClassDetailOriginalSessions: {
        where: { approvalRequest: { status: "PENDING" } },
        select: { approvalRequestId: true },
      },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
}

export async function getTutorNextSessions(tutorId: string, take = 3) {
  return prisma.classSession.findMany({
    where: {
      date: { gt: startOfToday() },
      status: "SCHEDULED",
      courseOffering: { tutorId },
    },
    include: {
      room: { select: { name: true } },
      courseOffering: {
        include: {
          room: { select: { name: true } },
          subject: { include: { gradeLevel: true } },
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
      },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take,
  });
}

export async function getTutorTodaySessions(tutorId: string) {
  return prisma.classSession.findMany({
    where: {
      date: startOfToday(),
      status: { not: "CANCELLED" },
      courseOffering: { tutorId },
    },
    include: {
      room: { select: { name: true } },
      courseOffering: {
        include: {
          room: { select: { name: true } },
          subject: { include: { gradeLevel: true } },
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
      },
    },
    orderBy: { startTime: "asc" },
  });
}

export async function getMarkableSessions(tutorId: string) {
  return prisma.classSession.findMany({
    where: {
      date: { lte: addDays(startOfToday(), 7) },
      status: { not: "CANCELLED" },
      courseOffering: { tutorId },
    },
    include: {
      courseOffering: { include: { subject: { include: { gradeLevel: true } } } },
      _count: { select: { attendance: true } },
    },
    orderBy: [{ date: "desc" }, { startTime: "asc" }],
    take: 30,
  });
}

export async function getAttendanceNeedsReview(tutorId: string) {
  return prisma.attendance.findMany({
    where: {
      note: "Auto-marked absent — no attendance recorded before class ended.",
      classSession: { courseOffering: { tutorId } },
    },
    include: {
      student: { include: { user: true } },
      classSession: { include: { courseOffering: { include: { subject: true } } } },
    },
    orderBy: { classSession: { date: "desc" } },
  });
}

export async function getSessionRoster(classSessionId: string) {
  const [session, makeupBookings] = await Promise.all([
    prisma.classSession.findUnique({
      where: { id: classSessionId },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        attendanceCode: true,
        courseOfferingId: true,
        courseOffering: {
          select: {
            subject: { select: { name: true } },
            enrolments: {
              where: { status: "ACTIVE" },
              select: {
                studentId: true,
                student: { select: { user: { select: { name: true } } } },
              },
            },
          },
        },
        attendance: true,
      },
    }),
    prisma.sessionReplacementDetail.findMany({
      where: { substituteSessionId: classSessionId, approvalRequest: { status: "APPROVED" } },
      select: {
        studentId: true,
        student: { select: { user: { select: { name: true } } } },
        originalSession: { select: { date: true } },
      },
    }),
  ]);
  if (!session) return null;

  const existing = new Map(
    session.attendance.map((row) => [row.studentId, row]),
  );

  const enrolledIds = new Set(session.courseOffering.enrolments.map((e) => e.studentId));

  return {
    session,
    roster: [
      ...session.courseOffering.enrolments.map((enrolment) => ({
        studentId: enrolment.studentId,
        name: enrolment.student.user.name,
        current: existing.get(enrolment.studentId) ?? null,
        isMakeup: false,
        makeupForDate: null as Date | null,
      })),
      ...makeupBookings
        .filter((booking) => !enrolledIds.has(booking.studentId))
        .map((booking) => ({
          studentId: booking.studentId,
          name: booking.student.user.name,
          current: existing.get(booking.studentId) ?? null,
          isMakeup: true,
          makeupForDate: booking.originalSession.date,
        })),
    ].sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function getTutorQuizzes(tutorId: string) {
  return prisma.quiz.findMany({
    where: { courseOffering: { tutorId } },
    include: {
      courseOffering: { include: { subject: { include: { gradeLevel: true } } } },
      _count: { select: { submissions: true } },
    },
    orderBy: { dueDate: "desc" },
  });
}

export async function getQuizSubmissionDetailForTutor(
  tutorId: string,
  quizId: string,
  studentId: string,
) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, courseOffering: { tutorId } },
    select: {
      id: true,
      title: true,
      instructions: true,
      questions: true,
      courseOffering: { select: { subject: { select: { name: true } } } },
      submissions: {
        where: { studentId },
        include: { student: { include: { user: true } } },
      },
    },
  });
  if (!quiz) return null;
  const rawSubmission = quiz.submissions[0];
  if (!rawSubmission) return null;
  const submission = {
    ...rawSubmission,
    comments: (await getQuizSubmissionCommentThread(rawSubmission.id)).map(
      (comment) => ({ ...comment, author: { name: comment.authorName } }),
    ),
  };

  return {
    id: quiz.id,
    title: quiz.title,
    instructions: quiz.instructions,
    subjectName: quiz.courseOffering.subject.name,
    questions: quiz.questions as unknown as QuizQuestion[],
    submission,
  };
}

function isAnswerCorrect(question: QuizQuestion, given: number | number[] | string): boolean {
  if (question.type === "SINGLE") {
    return given === question.correctIndex;
  }
  if (question.type === "MULTISELECT") {
    const selected = [...(Array.isArray(given) ? given : [])].sort((a, b) => a - b);
    const expected = [...(question.correctIndices ?? [])].sort((a, b) => a - b);
    return (
      selected.length === expected.length &&
      selected.every((value, i) => value === expected[i])
    );
  }
  if (question.type === "NUMBER") {
    return given === question.correctValue;
  }
  if (question.type === "TEXT") {
    return (
      String(given).trim().toLowerCase() ===
      (question.correctAnswer ?? "").trim().toLowerCase()
    );
  }
  return false;
}

export async function getQuizForEdit(tutorId: string, quizId: string) {
  return prisma.quiz.findFirst({
    where: { id: quizId, courseOffering: { tutorId } },
    select: {
      id: true,
      title: true,
      instructions: true,
      questions: true,
      dueDate: true,
      postAt: true,
      closesAt: true,
      showResultsToStudent: true,
      showRankingToStudent: true,
      allowRetake: true,
      randomizeQuestions: true,
      courseOfferingId: true,
    },
  });
}

export async function getQuizAnalytics(quizId: string, tutorId: string) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, courseOffering: { tutorId } },
    include: {
      courseOffering: {
        include: {
          subject: { include: { gradeLevel: true } },
          enrolments: {
            where: { status: "ACTIVE" },
            include: { student: { include: { user: true } } },
          },
        },
      },
      submissions: true,
    },
  });
  if (!quiz) return null;

  const submissionByStudent = new Map(
    quiz.submissions.map((submission) => [submission.studentId, submission]),
  );
  const roster = quiz.courseOffering.enrolments
    .map((enrolment) => {
      const submission = submissionByStudent.get(enrolment.studentId);
      return {
        studentId: enrolment.studentId,
        name: enrolment.student.user.name,
        submitted: submission != null,
        submittedAt: submission?.submittedAt ?? null,
        score: submission?.score ?? null,
        maxScore: submission?.maxScore ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const questions = quiz.questions as unknown as QuizQuestion[];
  const nameByStudent = new Map(roster.map((row) => [row.studentId, row.name]));

  const studentTally = new Map(
    quiz.submissions.map((submission) => [submission.studentId, { right: 0, wrong: 0 }]),
  );

  const questionStats = questions.map((question) => {
    const gradable = isAutoGradable(question);
    const hasOptions = question.type === "SINGLE" || question.type === "MULTISELECT";
    const isFreeText =
      question.type === "TEXT" || question.type === "TEXTAREA" || question.type === "NUMBER";
    const optionCounts = hasOptions ? new Array(question.options?.length ?? 0).fill(0) : [];
    let answered = 0;
    let correct = 0;
    let wrong = 0;
    const timings: number[] = [];
    const responses: { studentId: string; name: string; answer: string; isCorrect: boolean | null }[] = [];

    for (const submission of quiz.submissions) {
      const answers = submission.answers as Record<string, number | number[] | string>;
      const given = answers[question.id];
      if (given === undefined) continue;
      answered++;

      if (hasOptions) {
        const picked = Array.isArray(given) ? given : [given];
        for (const index of picked) {
          if (typeof index === "number" && optionCounts[index] !== undefined) {
            optionCounts[index]++;
          }
        }
      }

      let isCorrect: boolean | null = null;
      if (gradable) {
        isCorrect = isAnswerCorrect(question, given);
        if (isCorrect) correct++;
        else wrong++;

        const tally = studentTally.get(submission.studentId);
        if (tally) {
          if (isCorrect) tally.right++;
          else tally.wrong++;
        }
      }

      if (isFreeText) {
        responses.push({
          studentId: submission.studentId,
          name: nameByStudent.get(submission.studentId) ?? "Unknown",
          answer: String(given),
          isCorrect,
        });
      }

      const timing = (submission.questionTimings as Record<string, number> | null)?.[question.id];
      if (typeof timing === "number" && Number.isFinite(timing)) timings.push(timing);
    }

    const avgSeconds =
      timings.length > 0 ? timings.reduce((sum, t) => sum + t, 0) / timings.length : null;

    const correctIndices = hasOptions
      ? (question.type === "MULTISELECT"
          ? (question.correctIndices ?? [])
          : question.correctIndex !== undefined
            ? [question.correctIndex]
            : [])
      : [];

    const correctAnswerLabel =
      question.type === "TEXT"
        ? (question.correctAnswer ?? null)
        : question.type === "NUMBER"
          ? (question.correctValue !== undefined ? String(question.correctValue) : null)
          : null;

    responses.sort((a, b) => a.name.localeCompare(b.name));

    const clusterPool = gradable
      ? responses.filter((r) => r.isCorrect === false)
      : responses;
    const clusterCounts = new Map<string, { label: string; count: number }>();
    for (const response of clusterPool) {
      const key = response.answer.trim().toLowerCase();
      if (!key) continue;
      const existing = clusterCounts.get(key);
      if (existing) existing.count++;
      else clusterCounts.set(key, { label: response.answer.trim(), count: 1 });
    }
    const topCluster = [...clusterCounts.values()].sort((a, b) => b.count - a.count)[0];
    const commonAnswer = topCluster && topCluster.count >= 2 ? topCluster : null;

    return {
      id: question.id,
      prompt: question.prompt,
      answered,
      correct,
      wrong,
      gradable,
      options: hasOptions ? (question.options ?? []) : [],
      optionCounts,
      correctIndices,
      isFreeText,
      correctAnswerLabel,
      responses,
      commonAnswer,
      avgSeconds,
    };
  });

  const totalTimeByStudent = new Map<string, number>();
  for (const submission of quiz.submissions) {
    const timings = submission.questionTimings as Record<string, number> | null;
    if (!timings) continue;
    const total = Object.values(timings).reduce(
      (sum, t) => (typeof t === "number" && Number.isFinite(t) ? sum + t : sum),
      0,
    );
    if (total > 0) totalTimeByStudent.set(submission.studentId, total);
  }
  const paceRows = [...totalTimeByStudent.entries()]
    .map(([studentId, seconds]) => ({
      studentId,
      name: nameByStudent.get(studentId) ?? "Unknown",
      seconds,
    }))
    .sort((a, b) => a.seconds - b.seconds);
  const fastestFinisher = paceRows[0] ?? null;
  const slowestFinisher = paceRows.length > 1 ? paceRows[paceRows.length - 1] : null;

  const rightWrongInsight = [...studentTally.entries()]
    .map(([studentId, tally]) => ({
      studentId,
      name: nameByStudent.get(studentId) ?? "Unknown",
      right: tally.right,
      wrong: tally.wrong,
    }))
    .filter((row) => row.right + row.wrong > 0);
  const mostRight = [...rightWrongInsight].sort((a, b) => b.right - a.right)[0] ?? null;
  const mostWrong = [...rightWrongInsight].sort((a, b) => b.wrong - a.wrong)[0] ?? null;

  const leaderboard = roster
    .filter((row) => row.score !== null)
    .map((row) => ({
      studentId: row.studentId,
      name: row.name,
      score: row.score!,
      maxScore: row.maxScore!,
    }))
    .sort((a, b) => b.score - a.score);

  return {
    id: quiz.id,
    title: quiz.title,
    dueDate: quiz.dueDate,
    subjectName: quiz.courseOffering.subject.name,
    gradeLevel: quiz.courseOffering.subject.gradeLevel.label,
    roster,
    questionStats,
    submittedCount: quiz.submissions.length,
    rosterCount: roster.length,
    leaderboard,
    mostRight,
    mostWrong,
    fastestFinisher,
    slowestFinisher,
  };
}

export async function getQuizExportRows(quizId: string, tutorId: string) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, courseOffering: { tutorId } },
    include: {
      courseOffering: {
        include: {
          subject: true,
          enrolments: {
            where: { status: "ACTIVE" },
            include: { student: { include: { user: true } } },
          },
        },
      },
      submissions: true,
    },
  });
  if (!quiz) return null;

  const questions = quiz.questions as unknown as QuizQuestion[];
  const submissionByStudent = new Map(
    quiz.submissions.map((submission) => [submission.studentId, submission]),
  );

  function renderAnswer(question: QuizQuestion, given: unknown): string {
    if (given === undefined || given === null) return "";
    if (question.type === "SINGLE") {
      const index = given as number;
      return question.options?.[index] ?? "";
    }
    if (question.type === "MULTISELECT") {
      const indices = given as number[];
      return indices.map((i) => question.options?.[i] ?? "").join("; ");
    }
    return String(given);
  }

  const rows = quiz.courseOffering.enrolments
    .map((enrolment) => {
      const submission = submissionByStudent.get(enrolment.studentId);
      const answers = (submission?.answers ?? {}) as Record<string, unknown>;
      return {
        studentId: enrolment.studentId,
        name: enrolment.student.user.name,
        submitted: submission != null,
        submittedAt: submission?.submittedAt ?? null,
        score: submission?.score ?? null,
        maxScore: submission?.maxScore ?? null,
        answers: questions.map((question) => renderAnswer(question, answers[question.id])),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    title: quiz.title,
    subjectName: quiz.courseOffering.subject.name,
    questionPrompts: questions.map((q) => q.prompt),
    rows,
  };
}

export async function getUngradedSubmissions(tutorId: string) {
  return prisma.quizSubmission.findMany({
    where: { quiz: { courseOffering: { tutorId } } },
    include: {
      quiz: { include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } } },
      student: { include: { user: true } },
    },
    orderBy: [{ gradedAt: "asc" }, { submittedAt: "desc" }],
  });
}

export async function getUngradedHomeworkSubmissions(tutorId: string) {
  const submissions = await prisma.homeworkSubmission.findMany({
    where: {
      status: "SUBMITTED",
      score: null,
      homework: { courseOffering: { tutorId } },
    },
    include: {
      homework: { include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } } },
      student: { include: { user: true } },
    },
    orderBy: { submittedAt: "asc" },
  });

  const files = await attachmentsByOwner(
    AttachmentOwner.HOMEWORK_SUBMISSION,
    submissions.map((s) => s.id),
  );
  return submissions.map((s) => ({ ...s, attachments: files.get(s.id) ?? [] }));
}

export async function getAwaitingReplies(tutorId: string) {
  const comments = await prisma.comment.findMany({
    where: { ownerType: CommentOwner.HOMEWORK, deletedAt: null },
    include: { author: true },
    orderBy: { createdAt: "asc" },
  });
  if (comments.length === 0) return [];

  const homeworkRows = await prisma.homework.findMany({
    where: {
      id: { in: comments.map((comment) => comment.ownerId) },
      courseOffering: { tutorId },
    },
    include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } },
  });
  const homeworkById = new Map(homeworkRows.map((row) => [row.id, row]));

  const students = await prisma.studentProfile.findMany({
    where: { id: { in: comments.flatMap((c) => (c.studentContextId ? [c.studentContextId] : [])) } },
    include: { user: true },
  });
  const studentById = new Map(students.map((student) => [student.id, student]));

  const withContext = comments.flatMap((comment) => {
    const homework = comment.studentContextId ? homeworkById.get(comment.ownerId) : undefined;
    const student = comment.studentContextId ? studentById.get(comment.studentContextId) : undefined;
    return homework && student
      ? [{ ...comment, homework, student, homeworkId: comment.ownerId, studentId: comment.studentContextId! }]
      : [];
  });

  const byThread = new Map<string, (typeof withContext)[number][]>();
  for (const comment of withContext) {
    const key = `${comment.homeworkId}:${comment.studentId}`;
    const thread = byThread.get(key) ?? [];
    thread.push(comment);
    byThread.set(key, thread);
  }

  return [...byThread.values()]
    .map((thread) => thread[thread.length - 1])
    .filter((last) => last.author.role === "STUDENT")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function getAwaitingClassStreamReplies(tutorId: string) {
  const comments = await prisma.comment.findMany({
    where: { ownerType: CommentOwner.CLASS_POST, deletedAt: null },
    include: { author: { include: { studentProfile: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (comments.length === 0) return [];

  const posts = await prisma.classPost.findMany({
    where: {
      id: { in: comments.map((comment) => comment.ownerId) },
      courseOffering: { tutorId },
    },
    include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } },
  });
  const postById = new Map(posts.map((post) => [post.id, post]));

  const withPost = comments.flatMap((comment) => {
    const post = postById.get(comment.ownerId);
    return post ? [{ ...comment, announcement: post }] : [];
  });

  const byThread = new Map<string, (typeof withPost)[number][]>();
  for (const comment of withPost) {
    const thread = byThread.get(comment.ownerId) ?? [];
    thread.push(comment);
    byThread.set(comment.ownerId, thread);
  }

  return [...byThread.values()]
    .map((thread) => thread[thread.length - 1])
    .filter((last) => last.author.role === "STUDENT")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((comment) => ({
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt,
      announcementId: comment.ownerId,
      author: comment.author,
      announcement: comment.announcement,
    }));
}

export async function getPendingSchoolResults(tutorId: string) {
  const candidates = await prisma.testResult.findMany({
    where: {
      source: "SCHOOL",
      approvalRequest: { status: "PENDING" },
      student: { enrolments: { some: { status: "ACTIVE", courseOffering: { tutorId } } } },
    },
    include: {
      student: {
        include: {
          user: true,
          enrolments: {
            where: { status: "ACTIVE", courseOffering: { tutorId } },
            select: { courseOffering: { select: { subjectId: true } } },
          },
        },
      },
      subject: true,
    },
    orderBy: { createdAt: "asc" },
  });
  const filtered = candidates.filter((result) =>
    result.student.enrolments.some((e) => e.courseOffering.subjectId === result.subjectId),
  );

  const attachmentsByResult = await attachmentsByOwner(
    AttachmentOwner.TEST_RESULT,
    filtered.map((result) => result.id),
  );
  return filtered.map((result) => ({
    ...result,
    attachments: attachmentsByResult.get(result.id) ?? [],
  }));
}

export async function getTutorHomework(tutorId: string) {
  return prisma.homework.findMany({
    where: { courseOffering: { tutorId } },
    include: {
      courseOffering: { include: { subject: { include: { gradeLevel: true } } } },
      _count: { select: { submissions: { where: { status: "SUBMITTED" } } } },
    },
    orderBy: { dueDate: "desc" },
  });
}

export async function getStudentName(studentId: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    select: { user: { select: { name: true } } },
  });
  return student?.user.name ?? null;
}

export async function getHomeworkForEdit(tutorId: string, homeworkId: string) {
  return prisma.homework.findFirst({
    where: { id: homeworkId, courseOffering: { tutorId } },
    select: {
      id: true,
      title: true,
      description: true,
      dueDate: true,
      postAt: true,
      closesAt: true,
      allowResubmit: true,
      courseOfferingId: true,
    },
  });
}

export async function getHomeworkOverviewForTutor(tutorId: string, homeworkId: string) {
  const homework = await prisma.homework.findFirst({
    where: { id: homeworkId, courseOffering: { tutorId } },
    select: {
      id: true,
      title: true,
      description: true,
      dueDate: true,
      maxScore: true,
      courseOffering: {
        select: {
          subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
          enrolments: {
            where: { status: "ACTIVE" },
            include: { student: { include: { user: true } } },
          },
        },
      },
      submissions: true,
    },
  });
  if (!homework) return null;

  const materials = await attachmentsFor(AttachmentOwner.HOMEWORK, homework.id);

  const submissionByStudent = new Map(
    homework.submissions.map((submission) => [submission.studentId, submission]),
  );
  const roster = homework.courseOffering.enrolments
    .map((enrolment) => {
      const submission = submissionByStudent.get(enrolment.studentId);
      const submitted = submission?.status === "SUBMITTED";
      return {
        studentId: enrolment.studentId,
        name: enrolment.student.user.name,
        submitted,
        submittedAt: submitted ? submission!.submittedAt : null,
        score: submission?.score ?? null,
        graded: submission?.gradedAt != null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    id: homework.id,
    title: homework.title,
    description: homework.description,
    dueDate: homework.dueDate,
    maxScore: homework.maxScore,
    materials,
    subjectName: homework.courseOffering.subject.name,
    gradeLevel: homework.courseOffering.subject.gradeLevel.label,
    roster,
  };
}

export async function getHomeworkDetailForTutor(
  tutorId: string,
  homeworkId: string,
  studentId: string,
) {
  const homework = await prisma.homework.findFirst({
    where: { id: homeworkId, courseOffering: { tutorId } },
    select: {
      id: true,
      title: true,
      description: true,
      dueDate: true,
      maxScore: true,
      courseOfferingId: true,
      courseOffering: { select: { subject: { select: { name: true } } } },
      submissions: {
        where: { studentId },
        include: { student: { include: { user: true } } },
      },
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

export async function getClassMaterialsForTutor(tutorId: string, courseOfferingId: string) {
  const offering = await prisma.courseOffering.findFirst({
    where: { id: courseOfferingId, tutorId },
    select: { id: true },
  });
  if (!offering) return null;

  const materials = await prisma.attachment.findMany({
    where: { ownerType: "COURSE_OFFERING", ownerId: courseOfferingId, deletedAt: null },
    orderBy: { uploadedAt: "desc" },
  });
  return materials.map((material) => ({
    id: material.id,
    courseOfferingId: material.ownerId,
    title: material.title ?? "",
    fileUrl: material.url,
    fileName: material.fileName,
    sizeBytes: Number(material.sizeBytes),
    uploadedAt: material.uploadedAt,
  }));
}

export async function getTutorStudentsPaged(
  tutorId: string,
  params: TableParams,
) {
  const { q, filters } = params;

  const where: Prisma.StudentProfileWhereInput = {
    deletedAt: null,
    enrolments: { some: { status: "ACTIVE", courseOffering: { tutorId } } },
    ...(filters.grade ? { gradeLevel: { code: filters.grade } } : {}),
    ...(q
      ? { user: { name: { contains: q, mode: "insensitive" as const } } }
      : {}),
  };

  const total = await prisma.studentProfile.count({ where });
  const clamped = {
    ...params,
    page: Math.min(
      Math.max(1, params.page),
      Math.max(1, Math.ceil(total / params.pageSize)),
    ),
  };

  const students = await prisma.studentProfile.findMany({
    where,
    include: { user: true, gradeLevel: true },
    orderBy: { user: { name: params.dir } },
    ...toSkipTake(clamped),
  });

  const studentIds = students.map((student) => student.id);
  if (studentIds.length === 0) return { rows: [], total };

  const [enrolments, attendanceRows, testRows, quizRows] = await Promise.all([
    prisma.enrolment.findMany({
      where: {
        studentId: { in: studentIds },
        status: "ACTIVE",
        courseOffering: { tutorId },
      },
      include: { courseOffering: { include: { subject: true } } },
    }),
    prisma.attendance.groupBy({
      by: ["studentId", "status"],
      where: {
        studentId: { in: studentIds },
        classSession: { courseOffering: { tutorId } },
      },
      _count: { _all: true },
    }),
    prisma.testResult.findMany({
      where: { studentId: { in: studentIds } },
      select: { studentId: true, score: true, maxScore: true },
    }),
    prisma.quizSubmission.groupBy({
      by: ["studentId"],
      where: {
        studentId: { in: studentIds },
        quiz: { courseOffering: { tutorId } },
      },
      _count: { _all: true },
      _sum: { score: true, maxScore: true },
    }),
  ]);

  const subjectsBy = new Map<string, string[]>();
  for (const enrolment of enrolments) {
    const list = subjectsBy.get(enrolment.studentId) ?? [];
    list.push(enrolment.courseOffering.subject.name);
    subjectsBy.set(enrolment.studentId, list);
  }

  const attendanceBy = new Map<string, { present: number; total: number }>();
  for (const row of attendanceRows) {
    const entry = attendanceBy.get(row.studentId) ?? { present: 0, total: 0 };
    entry.total += row._count._all;
    if (row.status === "PRESENT" || row.status === "LATE") {
      entry.present += row._count._all;
    }
    attendanceBy.set(row.studentId, entry);
  }

  const testsBy = new Map<string, { ratio: number; count: number }>();
  for (const test of testRows) {
    const entry = testsBy.get(test.studentId) ?? { ratio: 0, count: 0 };
    entry.ratio += test.score / test.maxScore;
    entry.count++;
    testsBy.set(test.studentId, entry);
  }

  const quizBy = new Map(
    quizRows.map((row) => [
      row.studentId,
      {
        attempts: row._count._all,
        percent:
          row._sum.maxScore && row._sum.maxScore > 0
            ? Math.round(((row._sum.score ?? 0) / row._sum.maxScore) * 100)
            : null,
      },
    ]),
  );

  const rows = students.map((student) => {
    const attendance = attendanceBy.get(student.id);
    const tests = testsBy.get(student.id);
    const quiz = quizBy.get(student.id);

    return {
      studentId: student.id,
      name: student.user.name,
      email: student.user.email,
      gradeLevel: student.gradeLevel.label,
      school: student.school,
      subjects: subjectsBy.get(student.id) ?? [],
      attendanceRate:
        !attendance || attendance.total === 0
          ? null
          : Math.round((attendance.present / attendance.total) * 100),
      markedSessions: attendance?.total ?? 0,
      testAverage:
        !tests || tests.count === 0
          ? null
          : Math.round((tests.ratio / tests.count) * 100),
      testCount: tests?.count ?? 0,
      quizAverage: quiz?.percent ?? null,
      quizAttempts: quiz?.attempts ?? 0,
    };
  });

  return { rows, total };
}

export type TutorStudentRow = Awaited<
  ReturnType<typeof getTutorStudentsPaged>
>["rows"][number];

export async function getStudentDetailForTutor(tutorId: string, studentId: string) {
  const taught = await prisma.enrolment.findFirst({
    where: { studentId, status: "ACTIVE", courseOffering: { tutorId } },
    select: { id: true },
  });
  if (!taught) return null;

  const detail = await getStudentDetail(studentId, tutorId);
  if (!detail) return null;

  const myNote = detail.tutorNotes.find((note) => note.tutorId === tutorId);
  return {
    ...detail,
    myNoteForStudent: myNote?.noteForStudent ?? "",
    myNoteForParent: myNote?.noteForParent ?? "",
  };
}

const REPLACEMENT_COURSE_OFFERING_SELECT = {
  select: {
    room: { select: { name: true } },
    subject: {
      select: {
        id: true,
        name: true,
        gradeLevel: { select: { id: true, label: true } },
      },
    },
  },
} as const;

export async function getTutorReplacements(tutorId: string) {
  const details = await prisma.replacementClassDetail.findMany({
    where: { originalSession: { courseOffering: { tutorId } } },
    include: {
      originalSession: {
        include: { courseOffering: REPLACEMENT_COURSE_OFFERING_SELECT },
      },
      approvalRequest: {
        select: {
          reason: true,
          status: true,
          submittedAt: true,
          reviewedAt: true,
          requester: { select: { id: true, name: true, role: true } },
        },
      },
    },
    orderBy: [{ approvalRequest: { status: "asc" } }, { approvalRequest: { submittedAt: "desc" } }],
  });

  return details.map((detail) => ({
    id: detail.approvalRequestId,
    status: detail.approvalRequest.status,
    reason: detail.approvalRequest.reason,
    proposedDate: detail.proposedDate,
    proposedStartTime: detail.proposedStartTime,
    proposedEndTime: detail.proposedEndTime,
    createdAt: detail.approvalRequest.submittedAt,
    reviewedAt: detail.approvalRequest.reviewedAt,
    requestedBy: detail.approvalRequest.requester,
    originalSession: detail.originalSession,
  }));
}

export async function getReschedulableSessions(tutorId: string) {
  return prisma.classSession.findMany({
    where: {
      courseOffering: { tutorId },
      replacementClassDetailOriginalSessions: { none: { approvalRequest: { status: "PENDING" } } },
      replacedBy: null,
      OR: [
        { status: "SCHEDULED" },
        { status: "CANCELLED", cancellationReason: { startsWith: "Center closed:" } },
      ],
    },
    include: { courseOffering: REPLACEMENT_COURSE_OFFERING_SELECT },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take: 40,
  });
}

export async function getTutorSubjects(tutorId: string) {
  const rows = await prisma.tutorSubject.findMany({
    where: { tutorId },
    include: { subject: { include: { gradeLevel: true } } },
    orderBy: [{ subject: { gradeLevel: { sortOrder: "asc" } } }, { subject: { name: "asc" } }],
  });
  return rows.map((row) => row.subject);
}

export async function getTutorTeachingRequests(tutorId: string) {
  const details = await prisma.subjectTeachingDetail.findMany({
    where: { tutorId },
    include: {
      subject: { include: { gradeLevel: true } },
      approvalRequest: { select: { status: true, reason: true, submittedAt: true } },
    },
    orderBy: [{ approvalRequest: { status: "asc" } }, { approvalRequest: { submittedAt: "desc" } }],
  });
  return details.map((detail) => ({
    id: detail.approvalRequestId,
    subjectId: detail.subjectId,
    subject: detail.subject,
    status: detail.approvalRequest.status,
    reason: detail.approvalRequest.reason,
    createdAt: detail.approvalRequest.submittedAt,
  }));
}

export async function getTeachingRequestDetail(tutorId: string, id: string) {
  const detail = await prisma.subjectTeachingDetail.findFirst({
    where: { approvalRequestId: id, tutorId },
    select: {
      approvalRequestId: true,
      subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
      approvalRequest: {
        select: {
          reason: true,
          status: true,
          reviewNote: true,
          reviewedAt: true,
          submittedAt: true,
          reviewedBy: { select: { name: true } },
        },
      },
    },
  });
  if (!detail) return null;
  return {
    id: detail.approvalRequestId,
    reason: detail.approvalRequest.reason,
    status: detail.approvalRequest.status,
    reviewNote: detail.approvalRequest.reviewNote,
    reviewedAt: detail.approvalRequest.reviewedAt,
    createdAt: detail.approvalRequest.submittedAt,
    subject: detail.subject,
    reviewedBy: detail.approvalRequest.reviewedBy,
  };
}

export async function getClassOverviewForTutor(
  tutorId: string,
  courseOfferingId: string,
) {
  const offering = await prisma.courseOffering.findFirst({
    where: { id: courseOfferingId, tutorId },
    select: {
      id: true,
      name: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      room: { select: { name: true } },
      subject: {
        select: { id: true, name: true, gradeLevel: { select: { id: true, label: true } } },
      },
      examSubmissionEnabled: true,
      examSubmissionTitle: true,
      archivedVisibleToStudents: true,
      _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
    },
  });
  if (!offering) return null;
  return {
    courseOfferingId: offering.id,
    name: offering.name,
    subjectId: offering.subject.id,
    subjectName: offering.subject.name,
    gradeLevel: offering.subject.gradeLevel.label,
    gradeLevelId: offering.subject.gradeLevel.id,
    dayOfWeek: offering.dayOfWeek,
    startTime: offering.startTime,
    endTime: offering.endTime,
    room: offering.room?.name ?? null,
    studentCount: offering._count.enrolments,
    examSubmissionEnabled: offering.examSubmissionEnabled,
    examSubmissionTitle: offering.examSubmissionTitle,
    archivedVisibleToStudents: offering.archivedVisibleToStudents,
  };
}

export async function getClassworkOverviewForTutor(
  tutorId: string,
  courseOfferingId: string,
) {
  const [homework, quizzes, liveQuizzes, totalStudents] = await Promise.all([
    prisma.homework.findMany({
      where: { courseOfferingId, courseOffering: { tutorId } },
      select: {
        id: true,
        title: true,
        dueDate: true,
        maxScore: true,
        postAt: true,
        closesAt: true,
        _count: { select: { submissions: { where: { status: "SUBMITTED" } } } },
      },
      orderBy: { dueDate: "desc" },
    }),
    prisma.quiz.findMany({
      where: { courseOfferingId, courseOffering: { tutorId } },
      select: {
        id: true,
        title: true,
        dueDate: true,
        postAt: true,
        closesAt: true,
        _count: { select: { submissions: true } },
      },
      orderBy: { dueDate: "desc" },
    }),
    getLiveQuizzesForClasswork(courseOfferingId, tutorId),
    prisma.enrolment.count({
      where: { courseOfferingId, status: "ACTIVE" },
    }),
  ]);
  return { homework, quizzes, liveQuizzes, totalStudents };
}

export async function getParticipantsForTutor(
  tutorId: string,
  courseOfferingId: string,
) {
  const offering = await prisma.courseOffering.findFirst({
    where: { id: courseOfferingId, tutorId },
    select: { subject: { select: { gradeLevelId: true } }, showClassmatesToStudents: true },
  });
  if (!offering) return null;

  const [enrolments, eligible] = await Promise.all([
    prisma.enrolment.findMany({
      where: { courseOfferingId, status: { in: ["ACTIVE", "INVITED"] } },
      select: {
        id: true,
        status: true,
        enrolledAt: true,
        studentId: true,
        student: { select: { user: { select: { name: true } } } },
      },
      orderBy: { student: { user: { name: "asc" } } },
    }),
    prisma.studentProfile.findMany({
      where: {
        gradeLevelId: offering.subject.gradeLevelId,
        user: { status: "ACTIVE" },
      },
      select: { id: true, user: { select: { name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const takenIds = new Set(enrolments.map((row) => row.studentId));

  return {
    roster: enrolments
      .filter((row) => row.status === "ACTIVE")
      .map((row) => ({ studentId: row.studentId, name: row.student.user.name, enrolledAt: row.enrolledAt })),
    invited: enrolments
      .filter((row) => row.status === "INVITED")
      .map((row) => ({ studentId: row.studentId, name: row.student.user.name, invitedAt: row.enrolledAt })),
    eligible: eligible
      .filter((student) => !takenIds.has(student.id))
      .map((student) => ({ studentId: student.id, name: student.user.name })),
    showClassmatesToStudents: offering.showClassmatesToStudents,
  };
}

export async function getClassSessionsForTutor(
  tutorId: string,
  courseOfferingId: string,
) {
  const offering = await prisma.courseOffering.findFirst({
    where: { id: courseOfferingId, tutorId },
    select: { id: true, capacity: true },
  });
  if (!offering) return null;

  const sessions = await prisma.classSession.findMany({
    where: { courseOfferingId },
    select: {
      id: true,
      date: true,
      startTime: true,
      endTime: true,
      status: true,
      attendanceCode: true,
      attendanceCodeGeneratedAt: true,
      _count: { select: { attendance: true } },
    },
    orderBy: { date: "desc" },
    take: 60,
  });

  return sessions;
}

export async function getTutorThreads(tutorId: string, userId: string) {
  const conversations = await prisma.conversation.findMany({
    where: {
      kind: ConversationKind.PARENT_TUTOR,
      conversationParticipants: { some: { userId } },
    },
    include: {
      conversationParticipants: { include: { user: { select: { name: true } } } },
      studentContext: { include: { user: true, gradeLevel: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const threads = await Promise.all(
    conversations.map(async (conversation) => {
      const parentParticipant = conversation.conversationParticipants.find(
        (p) => p.participantRole === ConversationRole.PARENT,
      );
      const tutorParticipant = conversation.conversationParticipants.find((p) => p.userId === userId);
      const messages = await loadConversationMessages(conversation.id, userId);
      return {
        id: conversation.id,
        studentId: conversation.studentContextId ?? "",
        tutorId,
        parent: { user: { name: parentParticipant?.user.name ?? "Unknown" } },
        student: {
          user: { name: conversation.studentContext?.user.name ?? "Unknown" },
          gradeLevel: { label: conversation.studentContext?.gradeLevel.label ?? "" },
        },
        mutedByTutor: tutorParticipant?.mutedAt != null,
        createdAt: conversation.createdAt,
        messages,
      };
    }),
  );

  return threads.sort((a, b) => {
    const aLast = a.messages.at(-1)?.createdAt ?? a.createdAt;
    const bLast = b.messages.at(-1)?.createdAt ?? b.createdAt;
    return bLast.getTime() - aLast.getTime();
  });
}
