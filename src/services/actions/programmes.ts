"use server";

import { revalidatePath } from "next/cache";
import { AttachmentOwner, Prisma, ProgrammeCategory, Role } from "@prisma/client";
import {
  AuthorizationError,
  getSessionUser,
  requireRoleForAction,
  requireStudentProfile,
} from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { attachFile } from "@/services/files/attachments";
import { logAudit } from "@/services/audit";
import {
  checkedAnswer,
  isAutoGradable,
  isCorrectAnswer,
  parseQuizAnswer,
  type CheckedAnswer,
  type QuizAnswer,
  type QuizQuestion,
} from "@/services/quiz";
import { getSignQuiz } from "@/services/queries/programmes";
import { passesSignQuiz } from "@/lib/signQuizQuestions";
import { programmePublished } from "@/services/notifications/alerts";
import { programmeContentField } from "@/services/programmes";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";
import { z } from "zod";

async function recordProgress(
  studentId: string,
  programmeId: string,
  sourceEvent: string,
  status: "IN_PROGRESS" | "COMPLETED",
  lessonId?: string,
  activityId?: string,
) {
  const now = new Date();
  const existing = await prisma.programmeProgress.findFirst({
    where: { studentId, programmeId, lessonId: lessonId ?? null, activityId: activityId ?? null },
    select: { id: true },
  });
  const completedAt = status === "COMPLETED" ? now : null;
  if (existing) {
    await prisma.programmeProgress.update({
      where: { id: existing.id },
      data: { status, sourceEvent, completedAt },
    });
  } else {
    await prisma.programmeProgress.create({
      data: { studentId, programmeId, lessonId, activityId, status, sourceEvent, startedAt: now, completedAt },
    });
  }
}

export async function enrolInProgramme(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const user = await getSessionUser();
    if (!user || user.role !== Role.STUDENT) throw new AuthorizationError();
    const student = await requireStudentProfile(user.id);
    const programmeId = String(formData.get("programmeId") ?? "");

    const programme = await prisma.programme.findUnique({
      where: { id: programmeId },
      select: { status: true, name: true },
    });
    if (!programme || programme.status !== "PUBLISHED") {
      return fail("That programme isn't open for enrolment.");
    }

    await prisma.programmeEnrolment.upsert({
      where: { studentId_programmeId: { studentId: student.id, programmeId } },
      create: { studentId: student.id, programmeId },
      update: { status: "ACTIVE", droppedAt: null },
    });

    revalidatePath("/student/programmes");
    return ok(`Enrolled in ${programme.name}.`);
  });
}

const signPicksSchema = z.array(z.object({ src: z.string(), answer: z.string().nullable() })).max(500);

function parseJson(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value ?? ""));
  } catch {
    return null;
  }
}

export async function markLessonComplete(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const user = await getSessionUser();
    if (!user || user.role !== Role.STUDENT) throw new AuthorizationError();
    const student = await requireStudentProfile(user.id);
    const programmeId = String(formData.get("programmeId") ?? "");
    const lessonId = String(formData.get("lessonId") ?? "");

    const enrolment = await prisma.programmeEnrolment.findUnique({
      where: { studentId_programmeId: { studentId: student.id, programmeId } },
      select: { status: true },
    });
    if (!enrolment || enrolment.status !== "ACTIVE") {
      return fail("Enrol in this programme first.");
    }

    const lesson = await prisma.programmeLesson.findFirst({
      where: { id: lessonId, status: "PUBLISHED", module: { level: { programmeId } } },
      select: { id: true, title: true, images: true, assessments: { select: { id: true } } },
    });
    if (!lesson) return fail("That lesson could not be found.");

    const signQuiz = await getSignQuiz(programmeId, lesson);
    if (signQuiz) {
      const picks = signPicksSchema.safeParse(parseJson(formData.get("picks")));
      if (!picks.success || !passesSignQuiz(signQuiz.signs, picks.data, signQuiz.questionLimit)) {
        return fail("Score more than 50% to complete this lesson.");
      }
    } else if (lesson.assessments.length > 0) {
      return fail("Take the quiz to complete this lesson.");
    }
    await recordProgress(student.id, programmeId, "lesson_marked_complete", "COMPLETED", lessonId);
    revalidatePath(`/student/programmes/${programmeId}`);
    return ok("Marked complete.");
  });
}

const QUIZ_ALREADY_TAKEN = "You've already taken this quiz.";

async function openQuizAttempt(programmeId: string, assessmentId: string) {
  const user = await getSessionUser();
  if (!user || user.role !== Role.STUDENT) throw new AuthorizationError();
  const student = await requireStudentProfile(user.id);

  const assessment = await prisma.programmeAssessment.findFirst({
    where: { id: assessmentId, lesson: { status: "PUBLISHED", module: { level: { programmeId } } } },
    select: { questions: true, lessonId: true },
  });
  if (!assessment) return { error: "That quiz could not be found." };

  const enrolment = await prisma.programmeEnrolment.findUnique({
    where: { studentId_programmeId: { studentId: student.id, programmeId } },
    select: { status: true },
  });
  if (!enrolment || enrolment.status !== "ACTIVE") return { error: "Enrol in this programme first." };

  const questions = assessment.questions as unknown as QuizQuestion[];
  await prisma.programmeAssessmentSubmission.createMany({
    data: [{ assessmentId, studentId: student.id, answers: {}, maxScoreSnapshot: questions.length }],
    skipDuplicates: true,
  });
  const attempt = await readAttempt(assessmentId, student.id);
  if (attempt.status === "SUBMITTED") return { error: QUIZ_ALREADY_TAKEN };
  return { student, lessonId: assessment.lessonId, questions, attempt };
}

async function readAttempt(assessmentId: string, studentId: string) {
  const row = await prisma.programmeAssessmentSubmission.findUniqueOrThrow({
    where: { assessmentId_studentId: { assessmentId, studentId } },
    select: { id: true, status: true, answers: true },
  });
  return { ...row, answers: row.answers as Record<string, QuizAnswer> };
}

function unchangedAttempt(attempt: { id: string; answers: Record<string, QuizAnswer> }) {
  return { id: attempt.id, status: "DRAFT" as const, answers: { equals: attempt.answers } };
}

export async function checkQuizAnswer(
  programmeId: string,
  assessmentId: string,
  questionId: string,
  selected: number[],
): Promise<({ ok: true } & CheckedAnswer) | { ok: false; error: string }> {
  let checked: CheckedAnswer | null = null;
  const result = await guarded(async () => {
    const opened = await openQuizAttempt(String(programmeId), String(assessmentId));
    if ("error" in opened) return fail(opened.error!);
    const { attempt, questions, student } = opened;

    const question = questions.find((candidate) => candidate.id === questionId);
    if (!question) return fail("That quiz could not be found.");

    let locked: QuizAnswer | undefined = attempt.answers[question.id];
    if (locked === undefined) {
      const answer = parseQuizAnswer(question, [selected].flat().map(String));
      if (answer === null) return fail("Choose an answer first.");
      const { count } = await prisma.programmeAssessmentSubmission.updateMany({
        where: unchangedAttempt(attempt),
        data: { answers: { ...attempt.answers, [question.id]: answer } },
      });
      locked = count > 0 ? answer : (await readAttempt(assessmentId, student.id)).answers[question.id];
      if (locked === undefined) return fail("Could not check that answer. Try again.");
    }

    checked = checkedAnswer(question, locked);
    return ok();
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, ...checked! };
}

export async function submitProgrammeAssessment(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const programmeId = String(formData.get("programmeId") ?? "");
    const opened = await openQuizAttempt(programmeId, String(formData.get("assessmentId") ?? ""));
    if ("error" in opened) return fail(opened.error!);
    const { attempt, questions, student, lessonId } = opened;

    const answers: Record<string, QuizAnswer> = {};
    for (const question of questions) {
      const answer =
        attempt.answers[question.id] ??
        parseQuizAnswer(question, formData.getAll(`q-${question.id}`).map(String));
      if (answer === null) return fail("Answer every question before submitting.");
      answers[question.id] = answer;
    }
    const score = questions.filter((question) => isCorrectAnswer(question, answers[question.id])).length;
    const maxScore = questions.filter(isAutoGradable).length;

    const { count } = await prisma.programmeAssessmentSubmission.updateMany({
      where: unchangedAttempt(attempt),
      data: {
        answers,
        status: "SUBMITTED",
        maxScoreSnapshot: maxScore,
        tutorFinalScore: score,
        submittedAt: new Date(),
        gradedAt: new Date(),
      },
    });
    if (count === 0) return fail(QUIZ_ALREADY_TAKEN);
    await recordProgress(student.id, programmeId, "lesson_quiz_submitted", "COMPLETED", lessonId);

    revalidatePath(`/student/programmes/${programmeId}`);
    revalidatePath(`/student/programmes/${programmeId}/lessons/${lessonId}`);
    return ok(`Scored ${score}/${maxScore}.`);
  });
}

const interestResponseSchema = z.array(
  z.object({ questionId: z.string().uuid(), dimension: z.string(), value: z.coerce.number().min(1).max(5) }),
);

export async function submitInterestResponses(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const user = await getSessionUser();
    if (!user || user.role !== Role.STUDENT) throw new AuthorizationError();
    const student = await requireStudentProfile(user.id);

    let raw: unknown;
    try {
      raw = JSON.parse(String(formData.get("responses") ?? "[]"));
    } catch {
      return fail("Something went wrong submitting your answers. Try again.");
    }
    const parsed = interestResponseSchema.safeParse(raw);
    if (!parsed.success || parsed.data.length === 0) {
      return fail("Answer at least one question first.");
    }
    const responses = parsed.data;

    const session = await prisma.careerExplorationSession.create({
      data: { studentId: student.id, completedAt: new Date() },
    });

    await prisma.interestResponse.createMany({
      data: responses.map((r) => ({
        sessionId: session.id,
        questionId: r.questionId,
        studentId: student.id,
        value: r.value,
      })),
    });

    const byDimension = new Map<string, number[]>();
    for (const r of responses) {
      const list = byDimension.get(r.dimension) ?? [];
      list.push(r.value);
      byDimension.set(r.dimension, list);
    }
    const averaged = [...byDimension.entries()].map(([dimension, values]) => ({
      dimension,
      avg: values.reduce((sum, v) => sum + v, 0) / values.length,
    }));
    const strongInterests = averaged.filter((d) => d.avg >= 4).map((d) => d.dimension);
    const moderateInterests = averaged.filter((d) => d.avg >= 2.5 && d.avg < 4).map((d) => d.dimension);
    const areasToExplore = averaged.filter((d) => d.avg < 2.5).map((d) => d.dimension);

    await prisma.interestProfile.create({
      data: { sessionId: session.id, studentId: student.id, strongInterests, moderateInterests, areasToExplore },
    });

    revalidatePath("/student/career-exploration");
    return ok("Your interest profile is ready.");
  });
}

const createProgrammeSchema = z.object({
  category: z.enum(["IT", "MULTIMEDIA", "UNIVERSITY_CAREER", "DRIVING"] satisfies ProgrammeCategory[]),
  name: z.string().min(1, "Required"),
  description: z.string().min(1, "Required"),
});

export async function createProgramme(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN, Role.TUTOR);

    const parsed = createProgrammeSchema.safeParse({
      category: formData.get("category"),
      name: formData.get("name"),
      description: formData.get("description"),
    });
    if (!parsed.success) {
      return fail("Check the fields below.", firstErrors(parsed.error.flatten().fieldErrors));
    }

    const programme = await prisma.programme.create({
      data: { ...parsed.data, createdById: user.id, status: "DRAFT" },
    });
    await logAudit({
      actorId: user.id,
      action: "programme.create",
      entityType: "Programme",
      entityId: programme.id,
      after: { name: programme.name, category: programme.category },
    });

    revalidatePath("/admin/programmes");
    revalidatePath("/tutor/programmes");
    return ok(`"${programme.name}" created as a draft.`);
  });
}

export async function publishProgramme(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const programmeId = String(formData.get("programmeId") ?? "");

    const before = await prisma.programme.findUnique({
      where: { id: programmeId },
      select: { status: true, name: true },
    });
    if (!before) return fail("Programme not found.");

    const programme = await prisma.programme.update({
      where: { id: programmeId },
      data: { status: "PUBLISHED", approvedById: user.id, effectiveDate: new Date() },
    });
    await logAudit({
      actorId: user.id,
      action: "programme.publish",
      entityType: "Programme",
      entityId: programme.id,
      before: { status: before.status },
      after: { status: "PUBLISHED" },
    });

    const students = await prisma.user.findMany({
      where: { role: Role.STUDENT, status: "ACTIVE" },
      select: { id: true },
    });
    await programmePublished(
      students.map((student) => student.id),
      { name: programme.name, programmeId: programme.id },
    );

    revalidatePath("/admin/programmes");
    revalidatePath("/student/programmes");
    return ok(`"${programme.name}" is now published.`);
  });
}

export async function retireProgramme(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const programmeId = String(formData.get("programmeId") ?? "");

    const programme = await prisma.programme.update({
      where: { id: programmeId },
      data: { status: "RETIRED", retiredAt: new Date() },
    });
    await logAudit({
      actorId: user.id,
      action: "programme.retire",
      entityType: "Programme",
      entityId: programme.id,
      after: { status: "RETIRED" },
    });

    revalidatePath("/admin/programmes");
    revalidatePath("/student/programmes");
    return ok(`"${programme.name}" retired.`);
  });
}

const programmeDetailsSchema = z.object({
  programmeId: z.string().uuid(),
  name: z.string().trim().min(1, "Give the programme a name."),
  description: z.string().trim().min(1, "Describe what the programme covers."),
  targetAge: z.string().trim().optional(),
  targetGrade: z.string().trim().optional(),
  prerequisites: z.string().trim().optional(),
  learningObjectives: z.string().optional(),
});

function objectiveLines(raw: string | undefined): string[] {
  return (raw ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function revalidateProgramme(programmeId: string) {
  revalidatePath("/admin/programmes");
  revalidatePath(`/admin/programmes/${programmeId}`);
  revalidatePath("/tutor/programmes");
  revalidatePath(`/student/programmes/${programmeId}`);
}

const quizQuestionSchema = z
  .object({
    id: z.string().trim().min(1),
    prompt: z.string().trim().min(1, "Every question needs a prompt."),
    options: z.array(z.string().trim().min(1, "Options cannot be blank.")).min(2, "Give at least two options."),
    correctIndex: z.number().int().min(0),
    imageUrl: z.string().trim().optional(),
  })
  .refine((question) => question.correctIndex < question.options.length, {
    message: "Mark which option is the correct answer.",
  });

function parseQuestions(raw: FormDataEntryValue | null): unknown {
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const quizContentSchema = z.object({
  title: z.string().trim().min(1, "Give the quiz a title."),
  instructions: z.string().trim().optional(),
  randomizeOrder: z.boolean(),
  questions: z.array(quizQuestionSchema).min(1, "A quiz needs at least one question."),
});

function trimmedField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function saveProgrammeContent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const details = programmeDetailsSchema.safeParse({
      programmeId: formData.get("programmeId"),
      name: formData.get("name"),
      description: formData.get("description"),
      targetAge: formData.get("targetAge") ?? undefined,
      targetGrade: formData.get("targetGrade") ?? undefined,
      prerequisites: formData.get("prerequisites") ?? undefined,
      learningObjectives: formData.get("learningObjectives") ?? undefined,
    });
    if (!details.success) {
      return fail("Check the fields below.", firstErrors(details.error.flatten().fieldErrors));
    }

    const { programmeId, learningObjectives, ...programmeFields } = details.data;

    const programme = await prisma.programme.findUnique({
      where: { id: programmeId },
      select: {
        levels: {
          orderBy: { sortOrder: "asc" },
          select: {
            modules: {
              orderBy: { sortOrder: "asc" },
              select: {
                lessons: {
                  orderBy: { sortOrder: "asc" },
                  select: {
                    id: true,
                    assessments: { orderBy: { createdAt: "asc" }, select: { id: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!programme) return fail("That programme no longer exists.");

    const lessons = programme.levels.flatMap((level) =>
      level.modules.flatMap((module) => module.lessons),
    );

    const fieldErrors: Record<string, string> = {};

    const lessonWrites = lessons.map((lesson) => {
      const titleField = programmeContentField.lessonTitle(lesson.id);
      const bodyField = programmeContentField.lessonBody(lesson.id);
      const title = trimmedField(formData, titleField);
      const body = trimmedField(formData, bodyField);
      if (!title) fieldErrors[titleField] = "Give the lesson a title.";
      if (!body) fieldErrors[bodyField] = "Write the lesson content.";
      return { id: lesson.id, title, body };
    });

    const quizDrafts: { id: string; content: z.infer<typeof quizContentSchema> }[] = [];
    for (const assessment of lessons.flatMap((lesson) => lesson.assessments)) {
      const parsed = quizContentSchema.safeParse({
        title: trimmedField(formData, programmeContentField.quizTitle(assessment.id)),
        instructions: formData.get(programmeContentField.quizInstructions(assessment.id)) ?? undefined,
        randomizeOrder: formData.get(programmeContentField.quizRandomize(assessment.id)) === "on",
        questions: parseQuestions(formData.get(programmeContentField.quizQuestions(assessment.id))),
      });

      if (!parsed.success) {
        const flat = parsed.error.flatten();
        const titleProblem = flat.fieldErrors.title?.[0];
        if (titleProblem) fieldErrors[programmeContentField.quizTitle(assessment.id)] = titleProblem;
        const questionProblem = flat.fieldErrors.questions?.[0] ?? flat.formErrors[0];
        if (questionProblem) {
          fieldErrors[programmeContentField.quizQuestions(assessment.id)] = questionProblem;
        }
        continue;
      }

      quizDrafts.push({ id: assessment.id, content: parsed.data });
    }

    if (Object.keys(fieldErrors).length > 0) {
      return fail("Check the steps marked below.", fieldErrors);
    }

    const quizWrites: {
      id: string;
      title: string;
      instructions: string | null;
      randomizeOrder: boolean;
      questions: QuizQuestion[];
    }[] = [];

    for (const draft of quizDrafts) {
      const questions: QuizQuestion[] = [];
      for (const question of draft.content.questions) {
        const upload = formData.get(programmeContentField.questionImage(question.id));
        let imageUrl = question.imageUrl || undefined;

        if (upload instanceof File && upload.size > 0) {
          const stored = await attachFile({
            ownerType: AttachmentOwner.PROGRAMME_MATERIAL,
            ownerId: draft.id,
            kind: "materials",
            file: upload,
            uploadedById: user.id,
            title: question.prompt.slice(0, 120),
          });
          imageUrl = stored.url;
        }

        questions.push({
          id: question.id,
          type: "SINGLE",
          prompt: question.prompt,
          options: question.options,
          correctIndex: question.correctIndex,
          ...(imageUrl ? { imageUrl } : {}),
        });
      }

      quizWrites.push({
        id: draft.id,
        title: draft.content.title,
        instructions: draft.content.instructions || null,
        randomizeOrder: draft.content.randomizeOrder,
        questions,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.programme.update({
        where: { id: programmeId },
        data: {
          ...programmeFields,
          targetAge: programmeFields.targetAge || null,
          targetGrade: programmeFields.targetGrade || null,
          prerequisites: programmeFields.prerequisites || null,
          learningObjectives: objectiveLines(learningObjectives),
        },
      });

      for (const lesson of lessonWrites) {
        await tx.programmeLesson.update({
          where: { id: lesson.id },
          data: { title: lesson.title, body: lesson.body },
        });
      }

      for (const quiz of quizWrites) {
        await tx.programmeAssessment.update({
          where: { id: quiz.id },
          data: {
            title: quiz.title,
            instructions: quiz.instructions,
            randomizeOrder: quiz.randomizeOrder,
            questions: quiz.questions as unknown as Prisma.InputJsonValue,
          },
        });
      }
    });

    await logAudit({
      actorId: user.id,
      action: "programme.content.update",
      entityType: "Programme",
      entityId: programmeId,
      after: {
        name: programmeFields.name,
        lessons: lessonWrites.length,
        quizzes: quizWrites.length,
      },
    });

    revalidateProgramme(programmeId);
    return ok(`"${programmeFields.name}" saved.`);
  });
}
