import { notFound } from "next/navigation";
import { AttachmentOwner, ConversationKind } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  attachmentsByOwner,
  attachmentsFor,
} from "@/services/files/attachments";
import { requireParentProfile } from "@/middleware/auth/guards";
import { getHomeworkCommentThread } from "@/services/comments";
import { loadConversationMessages } from "@/services/conversations";

export interface ChildSummary {
  studentId: string;
  name: string;
  gradeLevel: string;
  relationship: string;
}

export async function getChildren(userId: string): Promise<ChildSummary[]> {
  const parent = await requireParentProfile(userId);
  const links = await prisma.parentStudentLink.findMany({
    where: { parentId: parent.id },
    include: {
      student: { include: { user: true, gradeLevel: true } },
      relationshipType: true,
    },
    orderBy: { student: { user: { name: "asc" } } },
  });

  return links.map((link) => ({
    studentId: link.studentId,
    name: link.student.user.name,
    gradeLevel: link.student.gradeLevel.label,
    relationship: link.relationshipType.label,
  }));
}

export async function resolveSelectedChild(
  userId: string,
  requestedId: string | undefined,
): Promise<{ children: ChildSummary[]; selected: ChildSummary | null }> {
  const children = await getChildren(userId);
  if (children.length === 0) return { children, selected: null };

  if (!requestedId) return { children, selected: children[0] };

  const selected = children.find((child) => child.studentId === requestedId);
  if (!selected) notFound();
  return { children, selected };
}

export async function getChildOverview(studentId: string) {
  const [enrolments, invoice, attendance, homework, nextSessions] =
    await Promise.all([
      prisma.enrolment.findMany({
        where: { studentId, status: "ACTIVE" },
        include: {
          courseOffering: {
            include: { subject: { include: { gradeLevel: true } }, tutor: { include: { user: true } } },
          },
        },
      }),
      prisma.invoice.findFirst({
        where: { studentId },
        orderBy: { period: { code: "desc" } },
        include: { period: { select: { code: true } } },
      }),
      prisma.attendance.groupBy({
        by: ["status"],
        where: { studentId },
        _count: true,
      }),
      prisma.homework.findMany({
        where: {
          courseOffering: {
            enrolments: { some: { studentId, status: "ACTIVE" } },
          },
          submissions: { none: { studentId, status: "SUBMITTED" } },
        },
        include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } },
        orderBy: { dueDate: "asc" },
        take: 5,
      }),
      prisma.classSession.findMany({
        where: {
          date: { gte: new Date(new Date().toDateString()) },
          courseOffering: {
            enrolments: { some: { studentId, status: "ACTIVE" } },
          },
          OR: [
            { status: "SCHEDULED" },
            { status: "CANCELLED", cancellationReason: { startsWith: "Center closed:" } },
          ],
        },
        include: {
          courseOffering: {
            include: { subject: { include: { gradeLevel: true } }, tutor: { include: { user: true } } },
          },
        },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        take: 5,
      }),
    ]);

  const total = attendance.reduce((sum, row) => sum + row._count, 0);
  const attended = attendance
    .filter((row) => row.status === "PRESENT" || row.status === "LATE")
    .reduce((sum, row) => sum + row._count, 0);

  return {
    enrolments,
    invoice,
    attendanceRate: total === 0 ? null : Math.round((attended / total) * 100),
    markedSessions: total,
    outstandingHomework: homework,
    nextSessions,
  };
}

export const PROGRESS_WINDOW = 20;

export async function getChildProgress(studentId: string, courseOfferingId?: string) {
  const subjectId = courseOfferingId
    ? (
        await prisma.courseOffering.findUnique({
          where: { id: courseOfferingId },
          select: { subjectId: true },
        })
      )?.subjectId
    : undefined;

  const [attendance, tests, quizzes, homework, notes] = await Promise.all([
    prisma.attendance.findMany({
      where: {
        studentId,
        ...(courseOfferingId && { classSession: { courseOfferingId } }),
      },
      include: {
        classSession: {
          include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } },
        },
      },
      orderBy: { classSession: { date: "desc" } },
      take: PROGRESS_WINDOW,
    }),
    prisma.testResult.findMany({
      where: {
        studentId,
        ...(subjectId && { subjectId }),
        ...(courseOfferingId && { source: "CENTER" }),
      },
      include: {
        subject: { include: { gradeLevel: true } },
        approvalRequest: { select: { status: true, reviewNote: true } },
      },
      orderBy: { date: "desc" },
      take: PROGRESS_WINDOW,
    }),
    prisma.quiz.findMany({
      where: {
        courseOffering: {
          enrolments: { some: { studentId, status: "ACTIVE" } },
          ...(courseOfferingId && { id: courseOfferingId }),
        },
        OR: [{ postAt: null }, { postAt: { lte: new Date() } }],
      },
      include: {
        courseOffering: { include: { subject: { include: { gradeLevel: true } } } },
        submissions: { where: { studentId } },
      },
      orderBy: { dueDate: "desc" },
      take: PROGRESS_WINDOW,
    }),
    prisma.homework.findMany({
      where: {
        courseOffering: {
          enrolments: { some: { studentId, status: "ACTIVE" } },
          ...(courseOfferingId && { id: courseOfferingId }),
        },
      },
      include: {
        courseOffering: { include: { subject: { include: { gradeLevel: true } } } },
        submissions: { where: { studentId } },
      },
      orderBy: { dueDate: "desc" },
      take: PROGRESS_WINDOW,
    }),
    prisma.tutorStudentNote.findMany({
      where: { studentId, noteForParent: { not: null } },
      select: { noteForParent: true, tutor: { select: { user: { select: { name: true } } } } },
    }),
  ]);

  const tutorNotesForParent = notes.map((note) => ({
    tutorName: note.tutor.user.name,
    note: note.noteForParent ?? "",
  }));

  const testAttachments = await attachmentsByOwner(
    AttachmentOwner.TEST_RESULT,
    tests.map((test) => test.id),
  );
  const testsWithAttachments = tests.map(({ approvalRequest, ...test }) => ({
    ...test,
    status: approvalRequest?.status ?? "APPROVED",
    reviewNote: approvalRequest?.reviewNote ?? null,
    attachments: testAttachments.get(test.id) ?? [],
  }));

  return { attendance, tests: testsWithAttachments, quizzes, homework, tutorNotesForParent };
}

export async function getHomeworkDetailForParent(studentId: string, homeworkId: string) {
  const homework = await prisma.homework.findFirst({
    where: {
      id: homeworkId,
      courseOffering: { enrolments: { some: { studentId, status: "ACTIVE" } } },
      OR: [{ postAt: null }, { postAt: { lte: new Date() } }],
    },
    select: {
      id: true,
      title: true,
      description: true,
      dueDate: true,
      maxScore: true,
      courseOffering: { select: { subject: { select: { name: true } } } },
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
    comments,
    submissions: homework.submissions.map((submission) => ({
      ...submission,
      attachments: submissionFiles.get(submission.id) ?? [],
    })),
  };
}

export async function getQuizDetailForParent(studentId: string, quizId: string) {
  const quiz = await prisma.quiz.findFirst({
    where: {
      id: quizId,
      courseOffering: { enrolments: { some: { studentId, status: "ACTIVE" } } },
    },
    select: {
      id: true,
      title: true,
      instructions: true,
      questions: true,
      showResultsToStudent: true,
      courseOffering: { select: { subject: { select: { name: true } } } },
      submissions: {
        where: { studentId },
        select: {
          submittedAt: true,
          score: true,
          maxScore: true,
          gradedAt: true,
          feedback: true,
          answers: true,
        },
      },
    },
  });
  if (!quiz) return null;
  const submission = quiz.submissions[0];
  if (!submission) return null;

  return {
    id: quiz.id,
    title: quiz.title,
    instructions: quiz.instructions,
    subjectName: quiz.courseOffering.subject.name,
    showResultsToStudent: quiz.showResultsToStudent,
    questions: quiz.questions,
    submission,
  };
}

export async function getChildThreads(userId: string, studentId: string) {
  await requireParentProfile(userId);

  const [conversations, tutors] = await Promise.all([
    prisma.conversation.findMany({
      where: {
        kind: ConversationKind.PARENT_TUTOR,
        studentContextId: studentId,
        conversationParticipants: { some: { userId } },
      },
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

  return { threads, tutors };
}
