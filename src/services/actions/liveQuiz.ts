"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertOwnsOffering,
  assertOwnsOfferingsSameSubject,
  requireRoleForAction,
  requireStudentProfile,
} from "@/middleware/auth/guards";
import { liveQuizSchema } from "@/models/validation/schemas";
import {
  computeAnswerPoints,
  computeEffectiveTimeLimitSeconds,
  computeSpeedTierPoints,
  getParticipantOptionOrder,
  getParticipantQuestionOrder,
  isExactMultiSelectMatch,
  resolveQuestionPoints,
  resolveTimeLimit,
  sumResolvedPoints,
  type LiveQuizQuestion,
} from "@/services/liveQuiz";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

function checkTotalMarksBudget(data: {
  questions: LiveQuizQuestion[];
  defaultPoints: number;
  totalMarks?: number;
}): ActionResult | null {
  if (!data.totalMarks) return null;
  const assigned = sumResolvedPoints(data.questions, data.defaultPoints, data.totalMarks);
  if (assigned <= data.totalMarks) return null;
  return fail(`Points assigned (${assigned}) exceed the total marks (${data.totalMarks}).`, {
    totalMarks: `${assigned} points assigned, but the total is only ${data.totalMarks}.`,
  });
}

export async function createLiveQuiz(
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

    const parsed = liveQuizSchema.safeParse({
      courseOfferingIds: formData.getAll("courseOfferingIds"),
      title: formData.get("title"),
      instructions: formData.get("instructions") ?? "",
      defaultTimeLimitSeconds: formData.get("defaultTimeLimitSeconds") ?? "20",
      defaultPoints: formData.get("defaultPoints") ?? "1000",
      totalMarks: String(formData.get("totalMarks") ?? "").trim() || undefined,
      quizTimeLimitMinutes: String(formData.get("quizTimeLimitMinutes") ?? "").trim() || undefined,
      autoAdvance: formData.get("autoAdvance") !== "false",
      randomizeQuestions: formData.get("randomizeQuestions") === "true",
      randomizeOptions: formData.get("randomizeOptions") === "true",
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

    const totalMarksError = checkTotalMarksBudget(parsed.data);
    if (totalMarksError) return totalMarksError;

    await assertOwnsOfferingsSameSubject(user, parsed.data.courseOfferingIds);

    await prisma.liveQuiz.createMany({
      data: parsed.data.courseOfferingIds.map((courseOfferingId) => ({
        courseOfferingId,
        title: parsed.data.title,
        instructions: parsed.data.instructions || null,
        questions: parsed.data.questions,
        defaultTimeLimitSeconds: parsed.data.defaultTimeLimitSeconds,
        defaultPoints: parsed.data.defaultPoints,
        totalMarks: parsed.data.totalMarks ?? null,
        quizTimeLimitMinutes: parsed.data.quizTimeLimitMinutes ?? null,
        autoAdvance: parsed.data.autoAdvance,
        randomizeQuestions: parsed.data.randomizeQuestions,
        randomizeOptions: parsed.data.randomizeOptions,
      })),
    });

    revalidatePath("/", "layout");
    return ok(
      parsed.data.courseOfferingIds.length > 1
        ? `Live quiz created for ${parsed.data.courseOfferingIds.length} classes.`
        : "Live quiz created.",
    );
  });
}

export async function updateLiveQuiz(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");

    const liveQuiz = await prisma.liveQuiz.findUnique({ where: { id } });
    if (!liveQuiz) return fail("That live quiz no longer exists.");
    await assertOwnsOffering(user, liveQuiz.courseOfferingId);

    let questions: unknown;
    try {
      questions = JSON.parse(String(formData.get("questions") ?? "[]"));
    } catch {
      return fail("The question list could not be read. Try re-adding a question.");
    }

    const parsed = liveQuizSchema
      .omit({ courseOfferingIds: true })
      .safeParse({
        title: formData.get("title"),
        instructions: formData.get("instructions") ?? "",
        defaultTimeLimitSeconds: formData.get("defaultTimeLimitSeconds") ?? "20",
        defaultPoints: formData.get("defaultPoints") ?? "1000",
        totalMarks: String(formData.get("totalMarks") ?? "").trim() || undefined,
        quizTimeLimitMinutes: String(formData.get("quizTimeLimitMinutes") ?? "").trim() || undefined,
        autoAdvance: formData.get("autoAdvance") !== "false",
        randomizeQuestions: formData.get("randomizeQuestions") === "true",
        randomizeOptions: formData.get("randomizeOptions") === "true",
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

    const totalMarksError = checkTotalMarksBudget(parsed.data);
    if (totalMarksError) return totalMarksError;

    await prisma.liveQuiz.update({
      where: { id },
      data: {
        title: parsed.data.title,
        instructions: parsed.data.instructions || null,
        questions: parsed.data.questions,
        defaultTimeLimitSeconds: parsed.data.defaultTimeLimitSeconds,
        defaultPoints: parsed.data.defaultPoints,
        totalMarks: parsed.data.totalMarks ?? null,
        quizTimeLimitMinutes: parsed.data.quizTimeLimitMinutes ?? null,
        autoAdvance: parsed.data.autoAdvance,
        randomizeQuestions: parsed.data.randomizeQuestions,
        randomizeOptions: parsed.data.randomizeOptions,
      },
    });

    revalidatePath("/", "layout");
    return ok("Live quiz updated.");
  });
}

export async function deleteLiveQuiz(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    const liveQuiz = await prisma.liveQuiz.findUnique({ where: { id } });
    if (!liveQuiz) return fail("That live quiz no longer exists.");
    await assertOwnsOffering(user, liveQuiz.courseOfferingId);

    await prisma.liveQuiz.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("Live quiz removed.");
  });
}

export async function startLiveQuizSession(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const liveQuizId = String(formData.get("liveQuizId") ?? "");
    const liveQuiz = await prisma.liveQuiz.findUnique({ where: { id: liveQuizId } });
    if (!liveQuiz) return fail("That live quiz no longer exists.");
    await assertOwnsOffering(user, liveQuiz.courseOfferingId);

    const existing = await prisma.liveQuizSession.findFirst({
      where: { liveQuizId, status: { not: "ENDED" } },
      orderBy: { createdAt: "desc" },
    });
    if (!existing) {
      await prisma.liveQuizSession.create({
        data: { liveQuizId, hostedById: user.id, status: "LOBBY" },
      });
    }

    revalidatePath("/", "layout");
    return ok();
  });
}

export async function advanceLiveQuizSession(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const sessionId = String(formData.get("sessionId") ?? "");
    const session = await prisma.liveQuizSession.findUnique({
      where: { id: sessionId },
      include: { liveQuiz: { select: { courseOfferingId: true, questions: true } } },
    });
    if (!session) return fail("That session no longer exists.");
    await assertOwnsOffering(user, session.liveQuiz.courseOfferingId);

    const total = (session.liveQuiz.questions as unknown as LiveQuizQuestion[]).length;

    if (session.status === "LOBBY") {
      await prisma.liveQuizSession.update({
        where: { id: sessionId },
        data: {
          status: "QUESTION",
          currentQuestionIndex: 0,
          questionStartedAt: new Date(),
          startedAt: new Date(),
        },
      });
    } else if (session.status === "QUESTION") {
      await prisma.liveQuizSession.update({ where: { id: sessionId }, data: { status: "REVEAL" } });
    } else if (session.status === "REVEAL") {
      await prisma.liveQuizSession.update({ where: { id: sessionId }, data: { status: "LEADERBOARD" } });
    } else if (session.status === "LEADERBOARD") {
      const nextIndex = session.currentQuestionIndex + 1;
      if (nextIndex < total) {
        await prisma.liveQuizSession.update({
          where: { id: sessionId },
          data: { status: "QUESTION", currentQuestionIndex: nextIndex, questionStartedAt: new Date() },
        });
      } else {
        await prisma.liveQuizSession.update({
          where: { id: sessionId },
          data: { status: "ENDED", endedAt: new Date() },
        });
      }
    }

    revalidatePath("/", "layout");
    return ok();
  });
}

export async function endLiveQuizSession(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const sessionId = String(formData.get("sessionId") ?? "");
    const session = await prisma.liveQuizSession.findUnique({
      where: { id: sessionId },
      include: { liveQuiz: { select: { courseOfferingId: true } } },
    });
    if (!session) return fail("That session no longer exists.");
    await assertOwnsOffering(user, session.liveQuiz.courseOfferingId);

    await prisma.liveQuizSession.update({
      where: { id: sessionId },
      data: { status: "ENDED", endedAt: new Date() },
    });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function joinLiveQuizSession(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const sessionId = String(formData.get("sessionId") ?? "");

    const session = await prisma.liveQuizSession.findUnique({
      where: { id: sessionId },
      include: { liveQuiz: { select: { courseOfferingId: true } } },
    });
    if (!session) return fail("That session no longer exists.");
    if (session.status === "ENDED") return fail("This session has already ended.");

    const enrolled = await prisma.enrolment.findFirst({
      where: { studentId: student.id, status: "ACTIVE", courseOfferingId: session.liveQuiz.courseOfferingId },
      select: { id: true },
    });
    if (!enrolled) return fail("You are not enrolled in that class.");

    await prisma.liveQuizParticipant.upsert({
      where: { sessionId_studentId: { sessionId, studentId: student.id } },
      create: { sessionId, studentId: student.id },
      update: {},
    });

    revalidatePath("/", "layout");
    return ok();
  });
}

export async function submitLiveQuizAnswer(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const sessionId = String(formData.get("sessionId") ?? "");
    const questionIndex = Number(formData.get("questionIndex"));
    const selectedIndexRaw = formData.get("selectedIndex");
    const selectedIndexesRaw = formData.get("selectedIndexes");
    if (!Number.isInteger(questionIndex)) {
      return fail("Invalid answer.");
    }

    const session = await prisma.liveQuizSession.findUnique({
      where: { id: sessionId },
      include: { liveQuiz: true, participants: { select: { joinedAt: true } } },
    });
    if (!session) return fail("That session no longer exists.");
    if (session.status !== "QUESTION" || session.currentQuestionIndex !== questionIndex) {
      return fail("That question isn't live anymore.");
    }
    if (!session.questionStartedAt) {
      return fail("That question hasn't started yet.");
    }

    const participant = await prisma.liveQuizParticipant.findUnique({
      where: { sessionId_studentId: { sessionId, studentId: student.id } },
    });
    if (!participant) return fail("Join the session first.");

    const existing = await prisma.liveQuizAnswer.findUnique({
      where: { participantId_questionIndex: { participantId: participant.id, questionIndex } },
    });
    if (existing) return fail("You already answered this question.");

    const questions = session.liveQuiz.questions as unknown as LiveQuizQuestion[];
    const questionOrder = getParticipantQuestionOrder(
      participant.id,
      questions.length,
      session.liveQuiz.randomizeQuestions,
    );
    const actualQuestionIndex = questionOrder[questionIndex];
    const question = questions[actualQuestionIndex];
    if (!question) return fail("That question no longer exists.");

    const optionOrder = getParticipantOptionOrder(
      participant.id,
      actualQuestionIndex,
      question.options.length,
      session.liveQuiz.randomizeOptions,
    );

    let actualSelectedIndex: number | null = null;
    let actualSelectedIndexes: number[] = [];
    let correct: boolean;

    if (question.multiSelect) {
      let picked: unknown;
      try {
        picked = JSON.parse(String(selectedIndexesRaw ?? "[]"));
      } catch {
        return fail("Invalid answer.");
      }
      if (!Array.isArray(picked) || !picked.every((n) => Number.isInteger(n))) {
        return fail("Invalid answer.");
      }
      if (picked.some((displayIndex) => displayIndex < 0 || displayIndex >= optionOrder.length)) {
        return fail("Invalid option.");
      }
      actualSelectedIndexes = (picked as number[]).map((displayIndex) => optionOrder[displayIndex]);
      correct = isExactMultiSelectMatch(actualSelectedIndexes, question.correctIndexes ?? []);
    } else {
      const selectedIndex = Number(selectedIndexRaw);
      if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= optionOrder.length) {
        return fail("Invalid option.");
      }
      actualSelectedIndex = optionOrder[selectedIndex];
      correct = actualSelectedIndex === question.correctIndex;
    }

    const roundSlotQuestion = questions[questionIndex] ?? question;
    const baseTimeLimitSeconds = resolveTimeLimit(roundSlotQuestion, session.liveQuiz.defaultTimeLimitSeconds);
    const isLateJoiner = participant.joinedAt > session.questionStartedAt;
    const questionStartedAt = isLateJoiner ? participant.joinedAt : session.questionStartedAt;
    const timeLimitSeconds = isLateJoiner
      ? baseTimeLimitSeconds
      : computeEffectiveTimeLimitSeconds(session.participants, session.questionStartedAt, baseTimeLimitSeconds);
    const secondsTaken = (Date.now() - questionStartedAt.getTime()) / 1000;
    const withinTime = secondsTaken <= timeLimitSeconds + 1;

    let pointsAwarded: number;
    if (correct && withinTime) {
      pointsAwarded =
        roundSlotQuestion.speedTiers && roundSlotQuestion.speedTiers.length > 0
          ? computeSpeedTierPoints(roundSlotQuestion.speedTiers, Math.min(secondsTaken, timeLimitSeconds))
          : computeAnswerPoints({
              correct: true,
              basePoints: resolveQuestionPoints(
                questions,
                session.liveQuiz.defaultPoints,
                session.liveQuiz.totalMarks,
              )[questionIndex],
              timeLimitSeconds,
              secondsTaken: Math.min(secondsTaken, timeLimitSeconds),
            });
    } else if (!correct) {
      pointsAwarded = roundSlotQuestion.challenging ? -(roundSlotQuestion.deductPoints ?? 0) : 0;
    } else {
      pointsAwarded = 0;
    }

    const newTotalScore = Math.max(0, participant.totalScore + pointsAwarded);

    await prisma.$transaction(async (tx) => {
      await tx.liveQuizAnswer.create({
        data: {
          sessionId,
          participantId: participant.id,
          questionIndex,
          selectedIndex: actualSelectedIndex,
          selectedIndexes: actualSelectedIndexes,
          correct,
          pointsAwarded,
        },
      });
      await tx.liveQuizParticipant.update({
        where: { id: participant.id },
        data: { totalScore: newTotalScore },
      });
    });

    revalidatePath("/", "layout");
    return ok();
  });
}
