import { prisma } from "@/models/db/prisma";
import type { SessionUser } from "@/middleware/auth/guards";
import {
  AuthorizationError,
  assertEnrolledInOffering,
  assertOwnsOffering,
  isAdminRole,
} from "@/middleware/auth/guards";
import { Role } from "@prisma/client";
import type { LiveQuizQuestion } from "@/services/liveQuiz";
import {
  computeEffectiveTimeLimitSeconds,
  getParticipantOptionOrder,
  getParticipantQuestionOrder,
  resolveQuestionPoints,
  resolveTimeLimit,
} from "@/services/liveQuiz";

export async function getLiveQuizForEdit(liveQuizId: string, user: SessionUser) {
  const liveQuiz = await prisma.liveQuiz.findUnique({ where: { id: liveQuizId } });
  if (!liveQuiz) return null;
  await assertOwnsOffering(user, liveQuiz.courseOfferingId);
  return liveQuiz;
}

export async function getLiveQuizForHost(liveQuizId: string, user: SessionUser) {
  const liveQuiz = await prisma.liveQuiz.findUnique({
    where: { id: liveQuizId },
    include: { courseOffering: { select: { id: true, name: true, subject: { select: { name: true } } } } },
  });
  if (!liveQuiz) return null;
  await assertOwnsOffering(user, liveQuiz.courseOfferingId);
  return liveQuiz;
}

export async function getLiveQuizzesForClasswork(courseOfferingId: string, tutorId: string) {
  const decks = await prisma.liveQuiz.findMany({
    where: { courseOfferingId, courseOffering: { tutorId } },
    select: {
      id: true,
      title: true,
      questions: true,
      createdAt: true,
      sessions: {
        where: { status: { not: "ENDED" } },
        select: { id: true, status: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return decks.map((deck) => ({
    id: deck.id,
    title: deck.title,
    questionCount: Array.isArray(deck.questions) ? deck.questions.length : 0,
    createdAt: deck.createdAt,
    activeSession: deck.sessions[0] ?? null,
  }));
}

export async function getLiveQuizzesForStudentClasswork(courseOfferingId: string, studentId: string) {
  const sessions = await prisma.liveQuizSession.findMany({
    where: {
      status: { not: "ENDED" },
      liveQuiz: { courseOfferingId },
    },
    select: {
      id: true,
      status: true,
      liveQuiz: { select: { id: true, title: true } },
      participants: { where: { studentId }, select: { id: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return sessions.map((session) => ({
    sessionId: session.id,
    status: session.status,
    liveQuizId: session.liveQuiz.id,
    title: session.liveQuiz.title,
    joined: session.participants.length > 0,
  }));
}

export interface LiveQuizSessionState {
  status: "LOBBY" | "QUESTION" | "REVEAL" | "TRANSITION" | "LEADERBOARD" | "ENDED";
  totalQuestions: number;
  currentQuestionIndex: number;
  questionStartedAt: string | null;
  startedAt: string | null;
  quizTimeLimitMinutes: number | null;
  phaseStartedAt: string | null;
  autoAdvance: boolean;
  question: {
    prompt: string;
    options: string[];
    timeLimitSeconds: number;
    points: number;
    correctIndex: number | null;
    multiSelect: boolean;
    correctIndexes: number[] | null;
    explanation: string | null;
    contentHidden: boolean;
    correctCount: number | null;
    notCorrectCount: number | null;
  } | null;
  participantCount: number;
  answeredCount: number;
  answerDistribution: number[] | null;
  leaderboard: { name: string; totalScore: number; isSelf: boolean }[] | null;
  questionStats:
    | {
        questionIndex: number;
        prompt: string | null;
        explanation: string | null;
        correctCount: number;
        wrongCount: number;
        timedOutCount: number;
        missedCount: number;
      }[]
    | null;
  self: {
    joined: boolean;
    hasAnsweredCurrent: boolean;
    myAnswerIndex: number | null;
    myAnswerIndexes: number[];
    myAnswerCorrect: boolean | null;
    myPointsAwarded: number | null;
    totalScore: number;
    rank: number | null;
  } | null;
  isHost: boolean;
}

type QuestionStats = NonNullable<LiveQuizSessionState["questionStats"]>;

async function computeQuestionStats(
  sessionId: string,
  questions: LiveQuizQuestion[],
  participantCount: number,
  randomizeQuestions: boolean,
): Promise<QuestionStats> {
  const grouped = await prisma.liveQuizAnswer.groupBy({
    by: ["questionIndex", "correct"],
    where: { sessionId },
    _count: { _all: true },
  });
  return questions
    .map((q, questionIndex) => {
      const correctCount = grouped.find((g) => g.questionIndex === questionIndex && g.correct)?._count._all ?? 0;
      const wrongCount = grouped.find((g) => g.questionIndex === questionIndex && !g.correct)?._count._all ?? 0;
      const missedCount = Math.max(0, participantCount - correctCount);
      const timedOutCount = Math.max(0, missedCount - wrongCount);
      return {
        questionIndex,
        prompt: randomizeQuestions ? null : q.prompt,
        explanation: randomizeQuestions ? null : (q.explanation ?? null),
        correctCount,
        wrongCount,
        timedOutCount,
        missedCount,
      };
    })
    .sort((a, b) => b.missedCount - a.missedCount || a.questionIndex - b.questionIndex);
}

export async function getLiveQuizDiscussData(sessionId: string, user: SessionUser) {
  const session = await prisma.liveQuizSession.findUnique({
    where: { id: sessionId },
    include: {
      liveQuiz: { select: { title: true, questions: true, randomizeQuestions: true, courseOfferingId: true } },
      participants: { select: { id: true } },
    },
  });
  if (!session) return null;
  await assertOwnsOffering(user, session.liveQuiz.courseOfferingId);

  const questions = session.liveQuiz.questions as unknown as LiveQuizQuestion[];
  const stats = await computeQuestionStats(
    sessionId,
    questions,
    session.participants.length,
    session.liveQuiz.randomizeQuestions,
  );
  return { title: session.liveQuiz.title, stats };
}

export async function getLiveQuizSessionState(
  sessionId: string,
  user: SessionUser,
): Promise<LiveQuizSessionState> {
  const session = await prisma.liveQuizSession.findUnique({
    where: { id: sessionId },
    include: {
      liveQuiz: true,
      participants: {
        select: {
          id: true,
          studentId: true,
          totalScore: true,
          joinedAt: true,
          student: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });
  if (!session) throw new AuthorizationError("That session no longer exists.");

  const isHost = isAdminRole(user.role) || user.role === Role.TUTOR;
  if (isHost) {
    await assertOwnsOffering(user, session.liveQuiz.courseOfferingId);
  } else {
    await assertEnrolledInOffering(user, session.liveQuiz.courseOfferingId);
  }

  if (
    session.status !== "ENDED" &&
    session.liveQuiz.quizTimeLimitMinutes &&
    session.startedAt &&
    Date.now() - session.startedAt.getTime() >= session.liveQuiz.quizTimeLimitMinutes * 60_000
  ) {
    await prisma.liveQuizSession.update({
      where: { id: sessionId },
      data: { status: "ENDED", endedAt: new Date() },
    });
    session.status = "ENDED";
  }

  if (session.liveQuiz.autoAdvance && session.status !== "ENDED") {
    const allQuestions = session.liveQuiz.questions as unknown as LiveQuizQuestion[];
    const totalQuestions = allQuestions.length;

    if (session.status === "QUESTION" && session.questionStartedAt) {
      const currentQuestion = allQuestions[session.currentQuestionIndex];
      const timeLimitSeconds = resolveTimeLimit(currentQuestion, session.liveQuiz.defaultTimeLimitSeconds);
      const effectiveTimeLimitSeconds = computeEffectiveTimeLimitSeconds(
        session.participants,
        session.questionStartedAt,
        timeLimitSeconds,
      );
      const elapsed = (Date.now() - session.questionStartedAt.getTime()) / 1000;
      const [answeredCount, participantCount] = await Promise.all([
        prisma.liveQuizAnswer.count({ where: { sessionId, questionIndex: session.currentQuestionIndex } }),
        prisma.liveQuizParticipant.count({ where: { sessionId } }),
      ]);
      const everyoneAnswered = participantCount > 0 && answeredCount >= participantCount;
      if (elapsed >= effectiveTimeLimitSeconds || everyoneAnswered) {
        const phaseStartedAt = new Date();
        const result = await prisma.liveQuizSession.updateMany({
          where: { id: sessionId, status: "QUESTION" },
          data: { status: "REVEAL", phaseStartedAt },
        });
        if (result.count > 0) {
          session.status = "REVEAL";
          session.phaseStartedAt = phaseStartedAt;
        }
      }
    } else if (session.status === "REVEAL" && session.phaseStartedAt) {
      const elapsed = (Date.now() - session.phaseStartedAt.getTime()) / 1000;
      if (elapsed >= 3) {
        const isLastQuestion = session.currentQuestionIndex + 1 >= totalQuestions;
        const phaseStartedAt = new Date();
        if (isLastQuestion) {
          const result = await prisma.liveQuizSession.updateMany({
            where: { id: sessionId, status: "REVEAL" },
            data: { status: "ENDED", endedAt: phaseStartedAt },
          });
          if (result.count > 0) session.status = "ENDED";
        } else {
          const nextIndex = session.currentQuestionIndex + 1;
          const result = await prisma.liveQuizSession.updateMany({
            where: { id: sessionId, status: "REVEAL" },
            data: { status: "TRANSITION", currentQuestionIndex: nextIndex, phaseStartedAt },
          });
          if (result.count > 0) {
            session.status = "TRANSITION";
            session.currentQuestionIndex = nextIndex;
            session.phaseStartedAt = phaseStartedAt;
          }
        }
      }
    } else if (session.status === "TRANSITION" && session.phaseStartedAt) {
      const elapsed = (Date.now() - session.phaseStartedAt.getTime()) / 1000;
      if (elapsed >= 2) {
        const questionStartedAt = new Date();
        const result = await prisma.liveQuizSession.updateMany({
          where: { id: sessionId, status: "TRANSITION" },
          data: { status: "QUESTION", questionStartedAt, phaseStartedAt: questionStartedAt },
        });
        if (result.count > 0) {
          session.status = "QUESTION";
          session.questionStartedAt = questionStartedAt;
          session.phaseStartedAt = questionStartedAt;
        }
      }
    }
  }

  const questions = session.liveQuiz.questions as unknown as LiveQuizQuestion[];
  const total = questions.length;
  const idx = session.currentQuestionIndex;
  const raw = idx < total ? questions[idx] : null;

  let questionStats: LiveQuizSessionState["questionStats"] = null;
  if (isHost && session.status === "ENDED") {
    questionStats = await computeQuestionStats(
      sessionId,
      questions,
      session.participants.length,
      session.liveQuiz.randomizeQuestions,
    );
  }

  const answersForCurrent = raw
    ? await prisma.liveQuizAnswer.findMany({
        where: { sessionId, questionIndex: idx },
        select: { participantId: true, selectedIndex: true, selectedIndexes: true, correct: true },
      })
    : [];

  const revealed = session.status === "REVEAL" || session.status === "LEADERBOARD" || session.status === "ENDED";

  let question: LiveQuizSessionState["question"] = null;
  let answerDistribution: number[] | null = null;
  const inQuestionPhase = session.status === "QUESTION" && session.questionStartedAt;
  let personalQuestionStartedAt = session.questionStartedAt;
  if (raw && session.status !== "TRANSITION") {
    const baseTimeLimitSeconds = resolveTimeLimit(raw, session.liveQuiz.defaultTimeLimitSeconds);
    const timeLimitSeconds = inQuestionPhase
      ? computeEffectiveTimeLimitSeconds(session.participants, session.questionStartedAt!, baseTimeLimitSeconds)
      : baseTimeLimitSeconds;
    const points = resolveQuestionPoints(
      questions,
      session.liveQuiz.defaultPoints,
      session.liveQuiz.totalMarks,
    )[idx];
    const hideForHost = Boolean(
      isHost &&
        session.liveQuiz.randomizeQuestions &&
        (session.status === "QUESTION" || session.status === "REVEAL"),
    );
    const correctCount = revealed ? answersForCurrent.filter((a) => a.correct).length : null;
    question = {
      prompt: hideForHost ? "" : raw.prompt,
      options: hideForHost ? [] : raw.options,
      timeLimitSeconds,
      points,
      correctIndex: hideForHost ? null : isHost || revealed ? raw.correctIndex : null,
      multiSelect: hideForHost ? false : (raw.multiSelect ?? false),
      correctIndexes: hideForHost ? null : isHost || revealed ? (raw.correctIndexes ?? []) : null,
      explanation: hideForHost ? null : (isHost || revealed) && raw.explanation ? raw.explanation : null,
      contentHidden: hideForHost,
      correctCount,
      notCorrectCount: correctCount === null ? null : session.participants.length - correctCount,
    };
    if (revealed && !session.liveQuiz.randomizeQuestions) {
      answerDistribution = raw.multiSelect
        ? raw.options.map(
            (_, optionIndex) => answersForCurrent.filter((a) => a.selectedIndexes.includes(optionIndex)).length,
          )
        : raw.options.map(
            (_, optionIndex) => answersForCurrent.filter((a) => a.selectedIndex === optionIndex).length,
          );
    }
  }

  const sortedParticipants = [...session.participants].sort((a, b) => b.totalScore - a.totalScore);
  const showLeaderboard = session.status === "LEADERBOARD" || session.status === "ENDED";

  let myParticipantId: string | null = null;
  let self: LiveQuizSessionState["self"] = null;
  if (!isHost) {
    const student = await prisma.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    const participant = student ? session.participants.find((p) => p.studentId === student.id) : undefined;
    myParticipantId = participant?.id ?? null;
    if (question && inQuestionPhase && participant && participant.joinedAt > session.questionStartedAt!) {
      personalQuestionStartedAt = participant.joinedAt;
      question = { ...question, timeLimitSeconds: resolveTimeLimit(raw!, session.liveQuiz.defaultTimeLimitSeconds) };
    }
    let optionOrder: number[] | null = null;
    if (question && raw && participant) {
      const questionOrder = getParticipantQuestionOrder(participant.id, total, session.liveQuiz.randomizeQuestions);
      const actualQuestionIndex = questionOrder[idx];
      const contentQuestion = questions[actualQuestionIndex] ?? raw;
      optionOrder = getParticipantOptionOrder(
        participant.id,
        actualQuestionIndex,
        contentQuestion.options.length,
        session.liveQuiz.randomizeOptions,
      );
      const order = optionOrder;
      question = {
        ...question,
        prompt: contentQuestion.prompt,
        options: order.map((originalIndex) => contentQuestion.options[originalIndex]),
        correctIndex: revealed ? order.indexOf(contentQuestion.correctIndex) : null,
        multiSelect: contentQuestion.multiSelect ?? false,
        correctIndexes: revealed
          ? (contentQuestion.correctIndexes ?? []).map((originalIndex) => order.indexOf(originalIndex))
          : null,
        explanation: revealed && contentQuestion.explanation ? contentQuestion.explanation : null,
      };
      if (answerDistribution) {
        const distribution = answerDistribution;
        answerDistribution = order.map((originalIndex) => distribution[originalIndex]);
      }
    }
    const myAnswer = participant
      ? answersForCurrent.find((a) => a.participantId === participant.id)
      : undefined;
    let myPointsAwarded: number | null = null;
    if (participant && myAnswer && revealed) {
      const answerRow = await prisma.liveQuizAnswer.findUnique({
        where: { participantId_questionIndex: { participantId: participant.id, questionIndex: idx } },
        select: { pointsAwarded: true },
      });
      myPointsAwarded = answerRow?.pointsAwarded ?? null;
    }
    self = {
      joined: Boolean(participant),
      hasAnsweredCurrent: Boolean(myAnswer),
      myAnswerIndex:
        revealed && myAnswer && myAnswer.selectedIndex !== null
          ? (optionOrder ? optionOrder.indexOf(myAnswer.selectedIndex) : myAnswer.selectedIndex)
          : null,
      myAnswerIndexes:
        revealed && myAnswer
          ? myAnswer.selectedIndexes.map((original) => (optionOrder ? optionOrder.indexOf(original) : original))
          : [],
      myAnswerCorrect: revealed && myAnswer ? myAnswer.correct : null,
      myPointsAwarded,
      totalScore: participant?.totalScore ?? 0,
      rank: participant
        ? sortedParticipants.findIndex((p) => p.id === participant.id) + 1
        : null,
    };
  }

  return {
    status: session.status,
    totalQuestions: total,
    currentQuestionIndex: idx,
    questionStartedAt: personalQuestionStartedAt?.toISOString() ?? null,
    startedAt: session.startedAt?.toISOString() ?? null,
    quizTimeLimitMinutes: session.liveQuiz.quizTimeLimitMinutes,
    phaseStartedAt: session.phaseStartedAt?.toISOString() ?? null,
    autoAdvance: session.liveQuiz.autoAdvance,
    question,
    participantCount: session.participants.length,
    answeredCount: answersForCurrent.length,
    answerDistribution,
    leaderboard:
      isHost || showLeaderboard
        ? sortedParticipants.map((p) => ({
            name: p.student.user.name,
            totalScore: p.totalScore,
            isSelf: p.id === myParticipantId,
          }))
        : null,
    questionStats,
    self,
    isHost,
  };
}
