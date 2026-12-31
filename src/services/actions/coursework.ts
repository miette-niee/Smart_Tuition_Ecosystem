"use server";

import { revalidatePath } from "next/cache";
import { ApprovalKind, AttachmentOwner, CommentOwner, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  attachFile,
  countAttachments,
  detachAllFor,
  detachFile,
} from "@/services/files/attachments";
import {
  assertCanAccessStudent,
  assertOwnsOffering,
  assertOwnsOfferingsSameSubject,
  requireRoleForAction,
  requireStudentProfile,
} from "@/middleware/auth/guards";
import {
  gradeSubmissionSchema,
  homeworkSchema,
  quizSchema,
  testResultReviewSchema,
  testResultSchema,
} from "@/models/validation/schemas";
import {
  checkHomeworkMaterialUpload,
  checkHomeworkUpload,
  checkPostAttachment,
  checkTestResultUpload,
} from "@/lib/uploads";
import { formatDate } from "@/lib/format";
import {
  courseMaterialAdded,
  feedbackLeft,
  homeworkAssigned,
  homeworkGradedForGuardians,
  quizPublished,
  quizResultReleased,
  schoolResultSubmitted,
  scoreBelowThreshold,
  studentCommented,
  tutorRepliedToComment,
} from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { isAutoGradable, isRequired, type QuizQuestion } from "@/services/quiz";
import { assertNotMuted } from "@/services/moderation/mutes";
import { moderateStudentText } from "@/services/moderation/profanity";
import { parseOptionalDateTime } from "@/lib/format";

function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

const LOW_SCORE_PERCENT = 50;

async function studentNameFor(studentProfileId: string): Promise<string> {
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentProfileId },
    select: { user: { select: { name: true } } },
  });
  return student?.user.name ?? "A student";
}

async function studentUserIdFor(studentProfileId: string): Promise<string | null> {
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentProfileId },
    select: { userId: true },
  });
  return student?.userId ?? null;
}

async function announceHomework(homeworkId: string): Promise<void> {
  try {
    const homework = await prisma.homework.findUnique({
      where: { id: homeworkId },
      select: {
        title: true,
        dueDate: true,
        courseOfferingId: true,
        courseOffering: { select: { subject: { select: { name: true } } } },
      },
    });
    if (!homework) return;
    await homeworkAssigned(homework.courseOfferingId, {
      title: homework.title,
      subject: homework.courseOffering.subject.name,
      due: formatDate(homework.dueDate),
      homeworkId,
    });
  } catch (error) {
    console.error("Could not send the announceHomework notification:", error);
  }
}

export async function createHomework(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = homeworkSchema.safeParse({
      courseOfferingIds: formData.getAll("courseOfferingIds"),
      title: formData.get("title"),
      description: formData.get("description") ?? "",
      attachmentUrl: formData.get("attachmentUrl") ?? "",
      dueDate: formData.get("dueDate"),
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const postAt = parseOptionalDateTime(formData.get("postAt"));
    const closesAt = parseOptionalDateTime(formData.get("closesAt"));
    if (postAt && closesAt && closesAt <= postAt) {
      return fail("The close time has to be after the post time.", {
        closesAt: "Has to be after the post time.",
      });
    }

    await assertOwnsOfferingsSameSubject(user, parsed.data.courseOfferingIds);

    const materialFiles = formData
      .getAll("materials")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (materialFiles.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`, {
        materials: "Too many files.",
      });
    }
    for (const file of materialFiles) {
      const problem = await checkHomeworkMaterialUpload(file);
      if (problem) return fail(problem, { materials: problem });
    }

    for (const courseOfferingId of parsed.data.courseOfferingIds) {
      const homework = await prisma.homework.create({
        data: {
          courseOfferingId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          dueDate: toUtcDate(parsed.data.dueDate),
          postAt,
          closesAt,
          allowResubmit: formData.get("allowResubmit") === "on",
        },
      });

      for (const [index, file] of materialFiles.entries()) {
        await attachFile({
          ownerType: AttachmentOwner.HOMEWORK,
          ownerId: homework.id,
          kind: "materials",
          file,
          uploadedById: user.id,
          sortOrder: index,
        });
      }

      if (!postAt || postAt <= new Date()) {
        await announceHomework(homework.id);
      }
    }

    revalidatePath("/", "layout");
    return ok(
      parsed.data.courseOfferingIds.length > 1
        ? `Homework posted to ${parsed.data.courseOfferingIds.length} classes.`
        : "Homework posted.",
    );
  });
}

export async function updateHomework(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");

    const homework = await prisma.homework.findUnique({
      where: { id },
      select: { id: true, courseOfferingId: true },
    });
    if (!homework) return fail("That homework no longer exists.");
    await assertOwnsOffering(user, homework.courseOfferingId);

    const parsed = homeworkSchema
      .omit({ courseOfferingIds: true })
      .safeParse({
        title: formData.get("title"),
        description: formData.get("description") ?? "",
        attachmentUrl: formData.get("attachmentUrl") ?? "",
        dueDate: formData.get("dueDate"),
      });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const postAt = parseOptionalDateTime(formData.get("postAt"));
    const closesAt = parseOptionalDateTime(formData.get("closesAt"));
    if (postAt && closesAt && closesAt <= postAt) {
      return fail("The close time has to be after the post time.", {
        closesAt: "Has to be after the post time.",
      });
    }

    const materialFiles = formData
      .getAll("materials")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    const materialCount = await countAttachments(
      AttachmentOwner.HOMEWORK,
      homework.id,
    );
    if (materialCount + materialFiles.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`, {
        materials: "Too many files.",
      });
    }
    for (const file of materialFiles) {
      const problem = await checkHomeworkMaterialUpload(file);
      if (problem) return fail(problem, { materials: problem });
    }

    await prisma.homework.update({
      where: { id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        dueDate: toUtcDate(parsed.data.dueDate),
        postAt,
        closesAt,
        allowResubmit: formData.get("allowResubmit") === "on",
      },
    });

    for (const [index, file] of materialFiles.entries()) {
      await attachFile({
        ownerType: AttachmentOwner.HOMEWORK,
        ownerId: id,
        kind: "materials",
        file,
        uploadedById: user.id,
        sortOrder: index,
      });
    }

    revalidatePath("/", "layout");
    return ok("Homework updated.");
  });
}

export async function deleteHomework(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    const homework = await prisma.homework.findUnique({
      where: { id },
      select: { id: true, courseOfferingId: true },
    });
    if (!homework) return fail("That homework no longer exists.");
    await assertOwnsOffering(user, homework.courseOfferingId);

    await detachAllFor(AttachmentOwner.HOMEWORK, homework.id);
    await prisma.homework.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("Homework removed.");
  });
}

export async function restoreHomework(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    const homework = await prisma.homework.findUnique({ where: { id } });
    if (!homework) return fail("That homework no longer exists.");
    await assertOwnsOffering(user, homework.courseOfferingId);

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const wasPastDue = homework.dueDate < today;
    await prisma.homework.update({
      where: { id },
      data: {
        closesAt: null,
        dueDate: wasPastDue ? today : homework.dueDate,
      },
    });
    revalidatePath("/", "layout");
    return ok(
      wasPastDue
        ? `Homework restored — its due date had passed, so it's now due today.`
        : "Homework restored.",
    );
  });
}

async function findOwnHomework(studentId: string, homeworkId: string) {
  return prisma.homework.findFirst({
    where: {
      id: homeworkId,
      courseOffering: {
        enrolments: { some: { studentId, status: "ACTIVE" } },
      },
    },
  });
}

export async function submitHomework(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const homeworkId = String(formData.get("homeworkId") ?? "");
    const note = String(formData.get("note") ?? "").trim();

    const homework = await findOwnHomework(student.id, homeworkId);
    if (!homework) return fail("That homework is not on your list.");
    if (homework.closesAt && new Date() > homework.closesAt) {
      return fail("This homework is no longer accepting submissions.");
    }

    await prisma.homeworkSubmission.upsert({
      where: { homeworkId_studentId: { homeworkId, studentId: student.id } },
      create: {
        homeworkId,
        studentId: student.id,
        note: note || null,
        status: "SUBMITTED",
        submittedAt: new Date(),
        maxScoreSnapshot: homework.maxScore ?? 100,
      },
      update: { note: note || null, status: "SUBMITTED", submittedAt: new Date() },
    });

    revalidatePath("/", "layout");
    return ok("Submitted.");
  });
}

export async function unsubmitHomework(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const homeworkId = String(formData.get("homeworkId") ?? "");

    const homework = await findOwnHomework(student.id, homeworkId);
    if (!homework) return fail("That homework is not on your list.");
    if (!homework.allowResubmit) {
      return fail("Your tutor has locked this homework once submitted.");
    }

    const submission = await prisma.homeworkSubmission.findUnique({
      where: { homeworkId_studentId: { homeworkId, studentId: student.id } },
    });
    if (!submission || submission.status !== "SUBMITTED") {
      return fail("You have not submitted this yet.");
    }

    await prisma.homeworkSubmission.update({
      where: { id: submission.id },
      data: { status: "DRAFT", submittedAt: null },
    });
    await prisma.homeworkUnsubmitLog.create({
      data: { homeworkId, studentId: student.id },
    });

    revalidatePath("/", "layout");
    return ok("Unsubmitted — make your changes and submit again.");
  });
}

export async function gradeHomeworkSubmission(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = gradeSubmissionSchema.safeParse({
      submissionId: formData.get("submissionId"),
      score: formData.get("score"),
      feedback: formData.get("feedback") ?? "",
    });
    if (!parsed.success) {
      return fail(
        "Check the score you entered.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const submission = await prisma.homeworkSubmission.findUnique({
      where: { id: parsed.data.submissionId },
      include: { homework: true },
    });
    if (!submission) return fail("That submission no longer exists.");

    await assertOwnsOffering(user, submission.homework.courseOfferingId);

    if (submission.homework.maxScore != null && parsed.data.score > submission.homework.maxScore) {
      return fail(`The score cannot be above ${submission.homework.maxScore}.`, {
        score: `Maximum is ${submission.homework.maxScore}.`,
      });
    }

    await prisma.homeworkSubmission.update({
      where: { id: submission.id },
      data: {
        score: parsed.data.score,
        feedback: parsed.data.feedback || null,
        gradedAt: new Date(),
      },
    });

    const maxScore = submission.homework.maxScore;
    const scoreLabel =
      maxScore != null ? `${parsed.data.score} out of ${maxScore}` : `${parsed.data.score}`;
    await homeworkGradedForGuardians(submission.studentId, {
      studentName: await studentNameFor(submission.studentId),
      title: submission.homework.title,
      score: scoreLabel,
      submissionId: submission.id,
    });
    if (parsed.data.feedback) {
      const studentUserId = await studentUserIdFor(submission.studentId);
      if (studentUserId) {
        await feedbackLeft(studentUserId, {
          title: submission.homework.title,
          submissionId: submission.id,
        });
      }
    }
    if (maxScore != null && maxScore > 0) {
      const percent = Math.round((parsed.data.score / maxScore) * 100);
      if (percent < LOW_SCORE_PERCENT) {
        await scoreBelowThreshold(submission.studentId, {
          title: submission.homework.title,
          percent,
          ref: `hw:${submission.id}`,
        });
      }
    }

    revalidatePath("/", "layout");
    return ok("Grade saved.");
  });
}

export async function uploadHomeworkFile(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const homeworkId = String(formData.get("homeworkId") ?? "");

    const homework = await findOwnHomework(student.id, homeworkId);
    if (!homework) return fail("That homework is not on your list.");

    const files = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (files.length === 0) {
      return fail("Choose a file first.", { files: "Choose a file." });
    }
    for (const file of files) {
      const problem = await checkHomeworkUpload(file);
      if (problem) return fail(problem, { files: problem });
    }

    const existing = await prisma.homeworkSubmission.findUnique({
      where: { homeworkId_studentId: { homeworkId, studentId: student.id } },
      select: { id: true, status: true },
    });
    if (existing?.status === "SUBMITTED") {
      return fail("Unsubmit first if you want to add more files.");
    }
    const attachedCount = existing
      ? await countAttachments(AttachmentOwner.HOMEWORK_SUBMISSION, existing.id)
      : 0;
    if (attachedCount + files.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`, { files: "Too many files." });
    }

    const submission =
      existing ??
      (await prisma.homeworkSubmission.create({
        data: {
          homeworkId,
          studentId: student.id,
          status: "DRAFT",
          maxScoreSnapshot: homework.maxScore ?? 100,
        },
      }));

    for (const file of files) {
      await attachFile({
        ownerType: AttachmentOwner.HOMEWORK_SUBMISSION,
        ownerId: submission.id,
        kind: "homework",
        file,
        uploadedById: user.id,
      });
    }

    revalidatePath("/", "layout");
    return ok("File attached.");
  });
}

export async function removeHomeworkFile(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const attachmentId = String(formData.get("attachmentId") ?? "");

    const attachment = await prisma.attachment.findFirst({
      where: {
        id: attachmentId,
        ownerType: AttachmentOwner.HOMEWORK_SUBMISSION,
        deletedAt: null,
      },
      select: { id: true, ownerId: true },
    });
    const submission = attachment
      ? await prisma.homeworkSubmission.findUnique({
          where: { id: attachment.ownerId },
          select: { studentId: true, status: true },
        })
      : null;
    if (!attachment || submission?.studentId !== student.id) {
      return fail("Nothing to remove.");
    }
    if (submission.status === "SUBMITTED") {
      return fail("Unsubmit first.");
    }

    await detachFile(attachmentId, {
      ownerType: AttachmentOwner.HOMEWORK_SUBMISSION,
      ownerId: attachment.ownerId,
    });

    revalidatePath("/", "layout");
    return ok("File removed.");
  });
}

async function announceHomeworkComment(v: {
  homeworkId: string;
  studentId: string;
  commentId: string;
  byTutor: boolean;
}): Promise<void> {
  try {
    const homework = await prisma.homework.findUnique({
      where: { id: v.homeworkId },
      select: {
        title: true,
        courseOffering: { select: { tutor: { select: { userId: true } } } },
      },
    });
    if (!homework) return;

    if (v.byTutor) {
      const studentUserId = await studentUserIdFor(v.studentId);
      if (!studentUserId) return;
      await tutorRepliedToComment(studentUserId, {
        title: homework.title,
        commentId: v.commentId,
      });
      return;
    }

    await studentCommented(homework.courseOffering.tutor.userId, {
      studentName: await studentNameFor(v.studentId),
      title: homework.title,
      commentId: v.commentId,
    });
  } catch (error) {
    console.error("Could not send the announceHomeworkComment notification:", error);
  }
}

export async function postHomeworkComment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.TUTOR);
    const homeworkId = String(formData.get("homeworkId") ?? "");
    let body = String(formData.get("body") ?? "").trim();

    const file = formData.get("image");
    const hasImage = file instanceof File && file.size > 0;
    if (!body && !hasImage) {
      return fail("Write something first.", { body: "Write something first." });
    }
    if (hasImage) {
      const problem = await checkPostAttachment(file as File);
      if (problem) return fail(problem);
    }

    const homework = await prisma.homework.findUnique({
      where: { id: homeworkId },
      select: { courseOfferingId: true },
    });
    if (!homework) return fail("That homework no longer exists.");

    let studentId = String(formData.get("studentId") ?? "");
    let moderationWarning: string | null = null;
    if (user.role === Role.STUDENT) {
      const student = await requireStudentProfile(user.id);
      const enrolled = await prisma.enrolment.findFirst({
        where: {
          studentId: student.id,
          status: "ACTIVE",
          courseOfferingId: homework.courseOfferingId,
        },
        select: { id: true },
      });
      if (!enrolled) return fail("That class is not on your timetable.");
      studentId = student.id;

      const offering = await prisma.courseOffering.findUnique({
        where: { id: homework.courseOfferingId },
        select: { tutor: { select: { userId: true } } },
      });
      await assertNotMuted(user.id, offering?.tutor.userId);

      const moderated = await moderateStudentText(user.id, body);
      body = moderated.body;
      moderationWarning = moderated.warning;
    } else {
      await assertOwnsOffering(user, homework.courseOfferingId);
      if (!studentId) return fail("Pick a student.");
    }

    const comment = await prisma.comment.create({
      data: {
        ownerType: CommentOwner.HOMEWORK,
        ownerId: homeworkId,
        studentContextId: studentId,
        authorId: user.id,
        body,
      },
    });

    if (hasImage) {
      await attachFile({
        ownerType: AttachmentOwner.COMMENT,
        ownerId: comment.id,
        kind: "comments",
        file: file as File,
        uploadedById: user.id,
      });
    }

    await announceHomeworkComment({
      homeworkId,
      studentId,
      commentId: comment.id,
      byTutor: user.role !== Role.STUDENT,
    });

    revalidatePath("/", "layout");
    return ok(moderationWarning ? `Comment posted. ${moderationWarning}` : "Comment posted.");
  });
}

async function announceQuiz(quizId: string): Promise<void> {
  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      select: {
        title: true,
        courseOfferingId: true,
        courseOffering: { select: { subject: { select: { name: true } } } },
      },
    });
    if (!quiz) return;
    await quizPublished(quiz.courseOfferingId, {
      title: quiz.title,
      subject: quiz.courseOffering.subject.name,
      quizId,
    });
  } catch (error) {
    console.error("Could not send the announceQuiz notification:", error);
  }
}

export async function createQuiz(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);

    let questions: unknown;
    try {
      questions = JSON.parse(String(formData.get("questions") ?? "[]"));
    } catch {
      return fail("The question list could not be read. Try re-adding a question.");
    }

    const parsed = quizSchema.safeParse({
      courseOfferingIds: formData.getAll("courseOfferingIds"),
      title: formData.get("title"),
      instructions: formData.get("instructions") ?? "",
      dueDate: formData.get("dueDate") ?? "",
      questions,
    });
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return fail(
        flat.formErrors[0] ??
          "Every question needs a prompt, at least two options, and a marked correct answer.",
        firstErrors(flat.fieldErrors),
      );
    }

    const postAt = parseOptionalDateTime(formData.get("postAt"));
    const closesAt = parseOptionalDateTime(formData.get("closesAt"));
    if (postAt && closesAt && closesAt <= postAt) {
      return fail("The close time has to be after the post time.", {
        closesAt: "Has to be after the post time.",
      });
    }

    await assertOwnsOfferingsSameSubject(user, parsed.data.courseOfferingIds);

    const quizRows = parsed.data.courseOfferingIds.map((courseOfferingId) => ({
        courseOfferingId,
        title: parsed.data.title,
        instructions: parsed.data.instructions || null,
        dueDate: parsed.data.dueDate ? toUtcDate(parsed.data.dueDate) : null,
        postAt,
        closesAt,
        questions: parsed.data.questions,
        showResultsToStudent: formData.get("showResultsToStudent") === "on",
        showRankingToStudent: formData.get("showRankingToStudent") === "on",
        allowRetake: formData.get("allowRetake") === "on",
        randomizeQuestions: formData.get("randomizeQuestions") === "on",
    }));
    for (const row of quizRows) {
      const quiz = await prisma.quiz.create({ data: row, select: { id: true } });
      if (!postAt || postAt <= new Date()) {
        await announceQuiz(quiz.id);
      }
    }

    revalidatePath("/", "layout");
    return ok(
      parsed.data.courseOfferingIds.length > 1
        ? `Quiz created for ${parsed.data.courseOfferingIds.length} classes.`
        : "Quiz created.",
    );
  });
}

export async function updateQuiz(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");

    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz) return fail("That quiz no longer exists.");
    await assertOwnsOffering(user, quiz.courseOfferingId);

    let questions: unknown;
    try {
      questions = JSON.parse(String(formData.get("questions") ?? "[]"));
    } catch {
      return fail("The question list could not be read. Try re-adding a question.");
    }

    const parsed = quizSchema
      .omit({ courseOfferingIds: true })
      .safeParse({
        title: formData.get("title"),
        instructions: formData.get("instructions") ?? "",
        dueDate: formData.get("dueDate") ?? "",
        questions,
      });
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return fail(
        flat.formErrors[0] ??
          "Every question needs a prompt, at least two options, and a marked correct answer.",
        firstErrors(flat.fieldErrors),
      );
    }

    const postAt = parseOptionalDateTime(formData.get("postAt"));
    const closesAt = parseOptionalDateTime(formData.get("closesAt"));
    if (postAt && closesAt && closesAt <= postAt) {
      return fail("The close time has to be after the post time.", {
        closesAt: "Has to be after the post time.",
      });
    }

    await prisma.quiz.update({
      where: { id },
      data: {
        title: parsed.data.title,
        instructions: parsed.data.instructions || null,
        dueDate: parsed.data.dueDate ? toUtcDate(parsed.data.dueDate) : null,
        postAt,
        closesAt,
        questions: parsed.data.questions,
        showResultsToStudent: formData.get("showResultsToStudent") === "on",
        showRankingToStudent: formData.get("showRankingToStudent") === "on",
        allowRetake: formData.get("allowRetake") === "on",
        randomizeQuestions: formData.get("randomizeQuestions") === "on",
      },
    });

    revalidatePath("/", "layout");
    return ok("Quiz updated.");
  });
}

export async function deleteQuiz(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz) return fail("That quiz no longer exists.");
    await assertOwnsOffering(user, quiz.courseOfferingId);

    await prisma.quiz.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("Quiz removed.");
  });
}

export async function restoreQuiz(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz) return fail("That quiz no longer exists.");
    await assertOwnsOffering(user, quiz.courseOfferingId);

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const wasPastDue = quiz.dueDate != null && quiz.dueDate < today;
    await prisma.quiz.update({
      where: { id },
      data: {
        closesAt: null,
        dueDate: wasPastDue ? today : quiz.dueDate,
      },
    });
    revalidatePath("/", "layout");
    return ok(
      wasPastDue
        ? `Quiz restored — its due date had passed, so it's now due today.`
        : "Quiz restored.",
    );
  });
}

export async function submitQuiz(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const quizId = String(formData.get("quizId") ?? "");

    const quiz = await prisma.quiz.findFirst({
      where: {
        id: quizId,
        courseOffering: {
          enrolments: { some: { studentId: student.id, status: "ACTIVE" } },
        },
      },
    });
    if (!quiz) return fail("That quiz is not on your list.");
    if (quiz.closesAt && new Date() > quiz.closesAt) {
      return fail("This quiz is no longer accepting submissions.");
    }

    const existing = await prisma.quizSubmission.findFirst({
      where: { quizId, studentId: student.id },
      orderBy: { submittedAt: "desc" },
    });
    if (existing && !quiz.allowRetake) {
      return fail("You have already submitted this quiz.");
    }

    const questions = quiz.questions as unknown as QuizQuestion[];
    const answers: Record<string, number | number[] | string> = {};
    let score = 0;

    for (const question of questions) {
      const name = `q-${question.id}`;

      if (question.type === "MULTISELECT") {
        const selected = formData
          .getAll(name)
          .map((v) => Number(v))
          .filter((n) => !Number.isNaN(n))
          .sort((a, b) => a - b);
        if (selected.length === 0) continue;
        answers[question.id] = selected;
        const correct = [...(question.correctIndices ?? [])].sort((a, b) => a - b);
        if (
          selected.length === correct.length &&
          selected.every((v, i) => v === correct[i])
        ) {
          score++;
        }
        continue;
      }

      const raw = formData.get(name);
      if (raw === null || String(raw).trim() === "") continue;

      if (question.type === "SINGLE") {
        const selected = Number(raw);
        if (Number.isNaN(selected)) continue;
        answers[question.id] = selected;
        if (selected === question.correctIndex) score++;
      } else if (question.type === "NUMBER") {
        const value = Number(raw);
        if (Number.isNaN(value)) continue;
        answers[question.id] = value;
        if (question.correctValue !== undefined && value === question.correctValue) {
          score++;
        }
      } else {
        const text = String(raw).trim();
        if (question.minLength !== undefined && text.length < question.minLength) {
          return fail(
            `"${question.prompt}" needs at least ${question.minLength} characters.`,
          );
        }
        if (question.maxLength !== undefined && text.length > question.maxLength) {
          return fail(
            `"${question.prompt}" can be at most ${question.maxLength} characters.`,
          );
        }
        answers[question.id] = text;
        if (
          question.type === "TEXT" &&
          question.correctAnswer?.trim() &&
          text.toLowerCase() === question.correctAnswer.trim().toLowerCase()
        ) {
          score++;
        }
      }
    }

    const missingRequired = questions.some(
      (q) => isRequired(q) && !(q.id in answers),
    );
    if (missingRequired) {
      return fail("Answer every required question before submitting.");
    }

    let questionTimings: Record<string, number> | undefined;
    try {
      const parsed = JSON.parse(String(formData.get("questionTimings") ?? "{}"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        questionTimings = parsed;
      }
    } catch {
    }

    if (existing) {
      await prisma.quizSubmission.update({
        where: { id: existing.id },
        data: {
          answers,
          questionTimings,
          score,
          maxScore: questions.length,
          submittedAt: new Date(),
          gradedAt: null,
          feedback: null,
        },
      });
    } else {
      await prisma.quizSubmission.create({
        data: {
          quizId,
          studentId: student.id,
          answers,
          questionTimings,
          score,
          maxScore: questions.length,
          maxScoreSnapshot: questions.length,
        },
      });
    }

    revalidatePath("/", "layout");
    return ok(
      questions.some((q) => !isAutoGradable(q))
        ? "Quiz submitted. Your tutor will read the written answers and confirm the score."
        : "Quiz submitted. Your tutor will confirm the score.",
    );
  });
}

export async function gradeSubmission(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = gradeSubmissionSchema.safeParse({
      submissionId: formData.get("submissionId"),
      score: formData.get("score"),
      feedback: formData.get("feedback") ?? "",
    });
    if (!parsed.success) {
      return fail(
        "Check the score you entered.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const submission = await prisma.quizSubmission.findUnique({
      where: { id: parsed.data.submissionId },
      include: { quiz: true },
    });
    if (!submission) return fail("That submission no longer exists.");

    await assertOwnsOffering(user, submission.quiz.courseOfferingId);

    if (parsed.data.score > submission.maxScore) {
      return fail(`The score cannot be above ${submission.maxScore}.`, {
        score: `Maximum is ${submission.maxScore}.`,
      });
    }

    await prisma.quizSubmission.update({
      where: { id: submission.id },
      data: {
        score: parsed.data.score,
        feedback: parsed.data.feedback || null,
        gradedAt: new Date(),
      },
    });

    await quizResultReleased(submission.studentId, {
      title: submission.quiz.title,
      score: `${parsed.data.score} out of ${submission.maxScore}`,
      submissionId: submission.id,
    });
    if (submission.maxScore > 0) {
      const percent = Math.round((parsed.data.score / submission.maxScore) * 100);
      if (percent < LOW_SCORE_PERCENT) {
        await scoreBelowThreshold(submission.studentId, {
          title: submission.quiz.title,
          percent,
          ref: `quiz:${submission.id}`,
        });
      }
    }

    revalidatePath("/", "layout");
    return ok("Grade saved.");
  });
}

export async function postQuizSubmissionComment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.TUTOR);
    const submissionId = String(formData.get("submissionId") ?? "");
    const body = String(formData.get("body") ?? "").trim();

    const file = formData.get("image");
    const hasImage = file instanceof File && file.size > 0;
    if (!body && !hasImage) {
      return fail("Write something first.", { body: "Write something first." });
    }
    if (hasImage) {
      const problem = await checkPostAttachment(file as File);
      if (problem) return fail(problem);
    }

    const submission = await prisma.quizSubmission.findUnique({
      where: { id: submissionId },
      include: { quiz: true },
    });
    if (!submission) return fail("That submission no longer exists.");

    if (user.role === Role.STUDENT) {
      const student = await requireStudentProfile(user.id);
      if (submission.studentId !== student.id) {
        return fail("That submission is not yours.");
      }
    } else {
      await assertOwnsOffering(user, submission.quiz.courseOfferingId);
    }

    const comment = await prisma.comment.create({
      data: {
        ownerType: CommentOwner.QUIZ_SUBMISSION,
        ownerId: submissionId,
        authorId: user.id,
        body,
      },
    });

    if (hasImage) {
      await attachFile({
        ownerType: AttachmentOwner.COMMENT,
        ownerId: comment.id,
        kind: "comments",
        file: file as File,
        uploadedById: user.id,
      });
    }

    revalidatePath("/", "layout");
    return ok("Comment posted.");
  });
}

export async function createTestResult(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = testResultSchema.safeParse({
      studentId: formData.get("studentId"),
      subjectId: formData.get("subjectId"),
      testName: formData.get("testName"),
      score: formData.get("score"),
      maxScore: formData.get("maxScore"),
      remarks: formData.get("remarks") ?? "",
      date: formData.get("date"),
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    await assertCanAccessStudent(user, parsed.data.studentId);

    if (parsed.data.score > parsed.data.maxScore) {
      return fail("The score cannot be above the maximum.", {
        score: `Maximum is ${parsed.data.maxScore}.`,
      });
    }

    if (user.role === Role.TUTOR) {
      const teaches = await prisma.courseOffering.findFirst({
        where: {
          subjectId: parsed.data.subjectId,
          tutor: { userId: user.id },
          enrolments: {
            some: { studentId: parsed.data.studentId, status: "ACTIVE" },
          },
        },
        select: { id: true },
      });
      if (!teaches) {
        return fail(
          "You can only record a result for a subject you teach this student.",
        );
      }
    }

    await prisma.testResult.create({
      data: {
        studentId: parsed.data.studentId,
        subjectId: parsed.data.subjectId,
        testName: parsed.data.testName,
        score: parsed.data.score,
        maxScore: parsed.data.maxScore,
        remarks: parsed.data.remarks || null,
        date: toUtcDate(parsed.data.date),
        recordedById: user.id,
      },
    });

    revalidatePath("/", "layout");
    return ok("Result recorded.");
  });
}

export async function submitClassExamResult(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");

    const enrolment = await prisma.enrolment.findFirst({
      where: { studentId: student.id, courseOfferingId, status: "ACTIVE" },
      select: {
        courseOffering: {
          select: { examSubmissionEnabled: true, examSubmissionTitle: true, subjectId: true },
        },
      },
    });
    if (!enrolment) return fail("You are not enrolled in that class.");
    if (!enrolment.courseOffering.examSubmissionEnabled) {
      return fail("Exam submission is not open for this class.");
    }
    const subjectId = enrolment.courseOffering.subjectId;
    const testName = enrolment.courseOffering.examSubmissionTitle;

    const rawScore = formData.get("score");
    if (rawScore === null || String(rawScore).trim() === "") {
      return fail("Enter a score.");
    }
    const score = Number(rawScore);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return fail("The score must be a number between 0 and 100.");
    }

    const attachments = formData
      .getAll("attachments")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (attachments.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`, {
        attachments: "Too many files.",
      });
    }
    for (const file of attachments) {
      const uploadError = await checkTestResultUpload(file);
      if (uploadError) return fail(uploadError);
    }

    const existing = await prisma.testResult.findFirst({
      where: {
        studentId: student.id,
        subjectId,
        testName,
        source: "SCHOOL",
        approvalRequest: { status: "PENDING" },
      },
      select: { id: true },
    });

    if (existing) {
      await detachAllFor(AttachmentOwner.TEST_RESULT, existing.id);
    }

    const result = existing
      ? await prisma.testResult.update({
          where: { id: existing.id },
          data: { score: Math.round(score), maxScore: 100, date: new Date() },
        })
      : await prisma.$transaction(async (tx) => {
          const request = await tx.approvalRequest.create({
            data: {
              requestKind: ApprovalKind.TEST_RESULT_REVIEW,
              requesterId: user.id,
              requesterRole: user.role,
              reason: `School exam result: ${testName}`,
            },
          });
          return tx.testResult.create({
            data: {
              studentId: student.id,
              subjectId,
              testName,
              score: Math.round(score),
              maxScore: 100,
              date: new Date(),
              source: "SCHOOL",
              approvalRequestId: request.id,
            },
          });
        });

    for (const file of attachments) {
      await attachFile({
        ownerType: AttachmentOwner.TEST_RESULT,
        ownerId: result.id,
        kind: "test-results",
        file,
        uploadedById: user.id,
      });
    }

    const tutors = await prisma.courseOffering.findMany({
      where: { subjectId, archivedAt: null },
      select: { tutor: { select: { userId: true } } },
    });
    await schoolResultSubmitted(
      tutors.map((offering) => offering.tutor.userId),
      { studentName: user.name, resultId: result.id },
    );

    revalidatePath("/", "layout");
    return ok("Submitted for review.");
  });
}

export async function reviewSchoolTestResult(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = testResultReviewSchema.safeParse({
      id: formData.get("id"),
      decision: formData.get("decision"),
      reviewNote: formData.get("reviewNote") ?? undefined,
    });
    if (!parsed.success) return fail("That decision could not be read.");

    const result = await prisma.testResult.findUnique({
      where: { id: parsed.data.id },
      include: { approvalRequest: true },
    });
    if (!result) return fail("That result no longer exists.");
    if (result.source !== "SCHOOL" || result.approvalRequest?.status !== "PENDING") {
      return fail("That result has already been reviewed.");
    }

    if (user.role === Role.TUTOR) {
      const teaches = await prisma.courseOffering.findFirst({
        where: {
          subjectId: result.subjectId,
          tutor: { userId: user.id },
          enrolments: { some: { studentId: result.studentId, status: "ACTIVE" } },
        },
        select: { id: true },
      });
      if (!teaches) {
        return fail("You can only review a result for a subject you teach this student.");
      }
    }

    await prisma.approvalRequest.update({
      where: { id: result.approvalRequest.id },
      data: {
        status: parsed.data.decision,
        reviewedById: user.id,
        reviewedAt: new Date(),
        reviewNote: parsed.data.reviewNote || null,
      },
    });

    revalidatePath("/", "layout");
    return ok(parsed.data.decision === "APPROVED" ? "Result approved." : "Result rejected.");
  });
}

export async function addCourseMaterial(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const courseOfferingIds = formData.getAll("courseOfferingIds").map(String).filter(Boolean);
    const title = String(formData.get("title") ?? "").trim();
    const fileUrl = String(formData.get("fileUrl") ?? "").trim();
    const files = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (courseOfferingIds.length === 0) return fail("Choose a class.");
    if (files.length === 0 && !fileUrl) {
      return fail("Upload a file or paste a link.", {
        fileUrl: "Upload a file above, or paste a link here.",
      });
    }
    if (files.length === 0 && title.length < 3) {
      return fail("Give the material a title.", { title: "Too short." });
    }
    if (files.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`, {
        file: "Too many files.",
      });
    }
    if (files.length > 0) {
      for (const file of files) {
        const problem = await checkHomeworkMaterialUpload(file);
        if (problem) return fail(problem, { file: problem });
      }
    } else if (!/^https?:\/\//.test(fileUrl)) {
      return fail("Enter a full link to the file.", {
        fileUrl: "Must start with http:// or https://",
      });
    }

    await assertOwnsOfferingsSameSubject(user, courseOfferingIds);

    const subjectNames = new Map(
      (
        await prisma.courseOffering.findMany({
          where: { id: { in: courseOfferingIds } },
          select: { id: true, subject: { select: { name: true } } },
        })
      ).map((offering) => [offering.id, offering.subject.name]),
    );

    for (const courseOfferingId of courseOfferingIds) {
      const subjectName = subjectNames.get(courseOfferingId) ?? "your class";
      if (files.length > 0) {
        for (const file of files) {
          const materialTitle =
            files.length === 1 && title.length >= 3
              ? title
              : file.name.replace(/\.[^./]+$/, "") || file.name;
          const attachment = await attachFile({
            ownerType: AttachmentOwner.COURSE_OFFERING,
            ownerId: courseOfferingId,
            kind: "materials",
            file,
            uploadedById: user.id,
            title: materialTitle,
          });
          await courseMaterialAdded(courseOfferingId, {
            name: materialTitle,
            subject: subjectName,
            materialId: attachment.id,
          });
        }
      } else {
        const attachment = await prisma.attachment.create({
          data: {
            ownerType: AttachmentOwner.COURSE_OFFERING,
            ownerId: courseOfferingId,
            title,
            url: fileUrl,
            storageKey: `link/${crypto.randomUUID()}`,
            fileName: title || fileUrl,
            contentType: "text/uri-list",
            sizeBytes: 0,
            uploadedById: user.id,
          },
        });
        await courseMaterialAdded(courseOfferingId, {
          name: title,
          subject: subjectName,
          materialId: attachment.id,
        });
      }
    }

    revalidatePath("/", "layout");
    const count = files.length > 1 ? files.length : 1;
    const suffix = courseOfferingIds.length > 1 ? ` across ${courseOfferingIds.length} classes` : "";
    return ok(count > 1 ? `${count} materials added${suffix}.` : `Material added${suffix}.`);
  });
}

export async function deleteCourseMaterial(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    const material = await prisma.attachment.findFirst({
      where: { id, ownerType: AttachmentOwner.COURSE_OFFERING, deletedAt: null },
    });
    if (!material) return fail("That material no longer exists.");
    await assertOwnsOffering(user, material.ownerId);

    await detachFile(id, {
      ownerType: AttachmentOwner.COURSE_OFFERING,
      ownerId: material.ownerId,
    });
    revalidatePath("/", "layout");
    return ok("Material removed.");
  });
}
