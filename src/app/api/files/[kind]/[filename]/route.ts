import { NextResponse } from "next/server";
import { getObject } from "@/lib/storage";
import { AttachmentOwner, CommentOwner, Role } from "@prisma/client";
import {
  assertCanAccessStudent,
  assertOwnsOffering,
  AuthorizationError,
  getSessionUser,
  isAdminRole,
  requireStudentProfile,
  type SessionUser,
} from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";

class NotFound extends Error {}

async function assertCanReachOffering(user: SessionUser, courseOfferingId: string): Promise<void> {
  if (isAdminRole(user.role)) return;
  if (user.role === Role.TUTOR) return assertOwnsOffering(user, courseOfferingId);
  if (user.role === Role.STUDENT) {
    const student = await requireStudentProfile(user.id);
    const enrolled = await prisma.enrolment.findFirst({
      where: { studentId: student.id, status: "ACTIVE", courseOfferingId },
      select: { id: true },
    });
    if (!enrolled) throw new AuthorizationError();
    return;
  }
  if (user.role === Role.PARENT) {
    const enrolled = await prisma.enrolment.findFirst({
      where: {
        status: "ACTIVE",
        courseOfferingId,
        student: { guardians: { some: { parent: { userId: user.id } } } },
      },
      select: { id: true },
    });
    if (!enrolled) throw new AuthorizationError();
    return;
  }
  throw new AuthorizationError();
}

async function assertCanReachConversation(user: SessionUser, conversationId: string): Promise<void> {
  if (isAdminRole(user.role)) return;
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    select: { id: true },
  });
  if (!participant) throw new AuthorizationError();
}

async function checkHomework(user: SessionUser, homeworkId: string): Promise<void> {
  const homework = await prisma.homework.findUnique({
    where: { id: homeworkId },
    select: { courseOfferingId: true },
  });
  if (!homework) throw new NotFound();
  await assertCanReachOffering(user, homework.courseOfferingId);
}

async function checkHomeworkSubmission(user: SessionUser, submissionId: string): Promise<void> {
  const submission = await prisma.homeworkSubmission.findUnique({
    where: { id: submissionId },
    select: { studentId: true },
  });
  if (!submission) throw new NotFound();
  await assertCanAccessStudent(user, submission.studentId);
}

async function checkQuizSubmission(user: SessionUser, submissionId: string): Promise<void> {
  const submission = await prisma.quizSubmission.findUnique({
    where: { id: submissionId },
    select: { studentId: true },
  });
  if (!submission) throw new NotFound();
  await assertCanAccessStudent(user, submission.studentId);
}

async function checkClassPost(user: SessionUser, postId: string): Promise<void> {
  const post = await prisma.classPost.findUnique({
    where: { id: postId },
    select: { courseOfferingId: true },
  });
  if (!post) throw new NotFound();
  await assertCanReachOffering(user, post.courseOfferingId);
}

async function checkCourseOffering(user: SessionUser, courseOfferingId: string): Promise<void> {
  await assertCanReachOffering(user, courseOfferingId);
}

async function checkMessage(user: SessionUser, messageId: string): Promise<void> {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { conversationId: true },
  });
  if (!message) throw new NotFound();
  await assertCanReachConversation(user, message.conversationId);
}

async function checkTestResult(user: SessionUser, testResultId: string): Promise<void> {
  const testResult = await prisma.testResult.findUnique({
    where: { id: testResultId },
    select: { studentId: true },
  });
  if (!testResult) throw new NotFound();
  await assertCanAccessStudent(user, testResult.studentId);
}

async function checkAppReport(user: SessionUser, reportId: string): Promise<void> {
  const report = await prisma.appReport.findUnique({
    where: { id: reportId },
    select: { userId: true },
  });
  if (!report) throw new NotFound();
  if (isAdminRole(user.role)) return;
  if (report.userId === user.id) return;
  throw new AuthorizationError();
}

async function checkApprovalRequest(user: SessionUser, requestId: string): Promise<void> {
  const request = await prisma.approvalRequest.findUnique({
    where: { id: requestId },
    select: { requesterId: true, onBehalfOfUserId: true },
  });
  if (!request) throw new NotFound();
  if (isAdminRole(user.role)) return;
  if (request.requesterId === user.id) return;
  if (request.onBehalfOfUserId === user.id) return;
  throw new AuthorizationError();
}

async function checkComment(user: SessionUser, commentId: string): Promise<void> {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { ownerType: true, ownerId: true },
  });
  if (!comment) throw new NotFound();
  await checkCommentOwner(user, comment.ownerType, comment.ownerId);
}

async function checkCommentOwner(user: SessionUser, ownerType: CommentOwner, ownerId: string): Promise<void> {
  switch (ownerType) {
    case CommentOwner.HOMEWORK:
      return checkHomework(user, ownerId);
    case CommentOwner.HOMEWORK_SUBMISSION:
      return checkHomeworkSubmission(user, ownerId);
    case CommentOwner.QUIZ_SUBMISSION:
      return checkQuizSubmission(user, ownerId);
    case CommentOwner.CLASS_POST:
      return checkClassPost(user, ownerId);
    case CommentOwner.TEST_RESULT:
      return checkTestResult(user, ownerId);
    case CommentOwner.PROGRAMME_PROJECT:
      return checkProgrammeProject(user, ownerId);
    case CommentOwner.PROGRAMME_ASSESSMENT_SUBMISSION:
      return checkProgrammeAssessmentSubmission(user, ownerId);
    default:
      ownerType satisfies never;
      throw new AuthorizationError();
  }
}

async function checkProgrammeLessonContent(user: SessionUser, lessonId: string): Promise<void> {
  const lesson = await prisma.programmeLesson.findUnique({
    where: { id: lessonId },
    select: { status: true },
  });
  if (!lesson) throw new NotFound();
  if (isAdminRole(user.role) || user.role === Role.TUTOR) return;
  if (lesson.status === "PUBLISHED") return;
  throw new AuthorizationError();
}

async function checkProgrammeActivity(user: SessionUser, activityId: string): Promise<void> {
  const activity = await prisma.programmeActivity.findUnique({
    where: { id: activityId },
    select: { status: true },
  });
  if (!activity) throw new NotFound();
  if (isAdminRole(user.role) || user.role === Role.TUTOR) return;
  if (activity.status === "PUBLISHED") return;
  throw new AuthorizationError();
}

async function checkProgrammeProject(user: SessionUser, projectId: string): Promise<void> {
  const project = await prisma.programmeProject.findUnique({
    where: { id: projectId },
    select: { studentId: true },
  });
  if (!project) throw new NotFound();
  await assertCanAccessStudent(user, project.studentId);
}

async function checkProgrammeAssessmentSubmission(user: SessionUser, submissionId: string): Promise<void> {
  const submission = await prisma.programmeAssessmentSubmission.findUnique({
    where: { id: submissionId },
    select: { studentId: true },
  });
  if (!submission) throw new NotFound();
  await assertCanAccessStudent(user, submission.studentId);
}

async function checkTemplate(user: SessionUser): Promise<void> {
  if (!isAdminRole(user.role)) throw new AuthorizationError();
}

const OWNER_CHECKS: Record<AttachmentOwner, (user: SessionUser, id: string) => Promise<void>> = {
  [AttachmentOwner.APPROVAL_REQUEST]: checkApprovalRequest,
  [AttachmentOwner.APP_REPORT]: checkAppReport,
  [AttachmentOwner.CLASS_POST]: checkClassPost,
  [AttachmentOwner.COMMENT]: checkComment,
  [AttachmentOwner.COURSE_OFFERING]: checkCourseOffering,
  [AttachmentOwner.HOMEWORK]: checkHomework,
  [AttachmentOwner.HOMEWORK_SUBMISSION]: checkHomeworkSubmission,
  [AttachmentOwner.MESSAGE]: checkMessage,
  [AttachmentOwner.PROGRAMME_ACTIVITY]: checkProgrammeActivity,
  [AttachmentOwner.PROGRAMME_MATERIAL]: checkProgrammeLessonContent,
  [AttachmentOwner.PROGRAMME_PROJECT]: checkProgrammeProject,
  [AttachmentOwner.TEST_RESULT]: checkTestResult,
};

const TEMPLATE_KINDS = new Set(["invoice-templates", "payslip-templates"]);

const ATTACHMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAIN_FILENAME = /^[A-Za-z0-9._-]+$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string; filename: string }> },
) {
  const { kind, filename } = await params;

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }

  if (TEMPLATE_KINDS.has(kind)) {
    try {
      await checkTemplate(user);
    } catch {
      return NextResponse.json({ error: "You do not have permission to view that file." }, { status: 403 });
    }
    if (!PLAIN_FILENAME.test(filename)) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    const bytes = await getObject(`uploads/${kind}/${filename}`);
    if (!bytes) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=0, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const dot = filename.lastIndexOf(".");
  if (dot <= 0) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const id = filename.slice(0, dot);
  if (!ATTACHMENT_ID.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const attachment = await prisma.attachment.findUnique({
    where: { id },
    select: { ownerType: true, ownerId: true, storageKey: true, contentType: true, deletedAt: true },
  });
  if (!attachment || attachment.deletedAt) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    await OWNER_CHECKS[attachment.ownerType](user, attachment.ownerId);
  } catch (error) {
    if (error instanceof NotFound) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: "You do not have permission to view that file." }, { status: 403 });
    }
    throw error;
  }

  const bytes = await getObject(attachment.storageKey);
  if (!bytes) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": attachment.contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=0, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
