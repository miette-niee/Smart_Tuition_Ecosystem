import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { advanceLiveQuizSession, createLiveQuiz, joinLiveQuizSession, submitLiveQuizAnswer } = await import(
  "@/services/actions/liveQuiz"
);
const { getLiveQuizSessionState } = await import("@/services/queries/liveQuiz");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const QUESTIONS = [
  { id: "q1", prompt: "2+2?", options: ["3", "4", "5"], correctIndex: 1 },
  { id: "q2", prompt: "Capital of France?", options: ["Paris", "Rome"], correctIndex: 0 },
];

const MULTI_QUESTIONS = [
  {
    id: "mq1",
    prompt: "Pick the primary colors",
    options: ["Red", "Green", "Blue", "Purple"],
    correctIndex: 0,
    multiSelect: true,
    correctIndexes: [0, 2],
  },
  QUESTIONS[1],
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createLiveQuiz", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.courseOffering.findMany.mockResolvedValue([
      { id: "co-1", subjectId: "subj-1", subject: { gradeLevelId: "grade-1" } },
    ]);
    db.liveQuiz.createMany.mockResolvedValue({ count: 1 });
  });

  function baseFields(overrides: Record<string, string> = {}) {
    return {
      courseOfferingIds: "co-1",
      title: "QA Deck",
      defaultTimeLimitSeconds: "20",
      defaultPoints: "1000",
      questions: JSON.stringify(QUESTIONS),
      ...overrides,
    };
  }

  it("rejects when point overrides push the assigned total past totalMarks", async () => {
    const overQuestions = [
      { ...QUESTIONS[0], points: 60 },
      { ...QUESTIONS[1], points: 60 },
    ];
    const result = await createLiveQuiz(
      null,
      form(baseFields({ totalMarks: "100", questions: JSON.stringify(overQuestions) })),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.totalMarks).toBeTruthy();
    expect(db.liveQuiz.createMany).not.toHaveBeenCalled();
  });

  it("accepts totalMarks when the assigned total fits, auto-splitting the rest", async () => {
    const result = await createLiveQuiz(null, form(baseFields({ totalMarks: "100" })));

    expect(result.ok).toBe(true);
    expect(db.liveQuiz.createMany).toHaveBeenCalledOnce();
    expect(db.liveQuiz.createMany.mock.calls[0][0].data[0].totalMarks).toBe(100);
  });

  it("saves totalMarks as null when left blank", async () => {
    const result = await createLiveQuiz(null, form(baseFields()));

    expect(result.ok).toBe(true);
    expect(db.liveQuiz.createMany.mock.calls[0][0].data[0].totalMarks).toBeNull();
  });
});

describe("submitLiveQuizAnswer", () => {
  const STUDENT_USER = sessionUser("STUDENT");
  const NOW = new Date("2026-08-19T10:00:00.000Z");

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: STUDENT_USER } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  function baseSession(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      id: "session-1",
      status: "QUESTION",
      currentQuestionIndex: 0,
      questionStartedAt: NOW,
      participants: [{ joinedAt: NOW }],
      liveQuiz: {
        questions: QUESTIONS,
        defaultTimeLimitSeconds: 20,
        defaultPoints: 1000,
      },
      ...overrides,
    };
  }

  it("rejects when the question isn't currently live", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession({ status: "REVEAL" }));

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(false);
    expect(db.liveQuizAnswer.create).not.toHaveBeenCalled();
  });

  it("rejects a student who hasn't joined", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
    db.liveQuizParticipant.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Join the session first");
  });

  it("rejects a second answer to the same question", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue({ id: "existing-answer" });

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("already answered");
  });

  it("awards near-full points for a fast correct answer", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);
    vi.setSystemTime(new Date(NOW.getTime() + 2000));

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.correct).toBe(true);
    expect(created.selectedIndex).toBe(1);
    expect(created.pointsAwarded).toBe(950);
    expect(db.liveQuizParticipant.update).toHaveBeenCalledWith({
      where: { id: "participant-1" },
      data: { totalScore: 950 },
    });
  });

  it("scores a late joiner's answer against their own join time, not the shared start", async () => {
    const lateJoinedAt = new Date(NOW.getTime() + 15_000);
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession({ participants: [{ joinedAt: lateJoinedAt }] }));
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0, joinedAt: lateJoinedAt });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);
    vi.setSystemTime(new Date(lateJoinedAt.getTime() + 1000));

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.pointsAwarded).toBe(975);
  });

  it("extends a non-late participant's own scoring window when someone else joined late", async () => {
    const lateJoinedAt = new Date(NOW.getTime() + 10_000);
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ participants: [{ joinedAt: NOW }, { joinedAt: lateJoinedAt }] }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0, joinedAt: NOW });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);
    vi.setSystemTime(new Date(NOW.getTime() + 22_000));

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.correct).toBe(true);
    expect(created.pointsAwarded).toBe(633);
  });

  it("scores off the deck's totalMarks auto-split share when the deck has one", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ liveQuiz: { questions: QUESTIONS, defaultTimeLimitSeconds: 20, defaultPoints: 1000, totalMarks: 100 } }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.pointsAwarded).toBe(50);
  });

  it("awards zero points for a wrong answer", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "0" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.correct).toBe(false);
    expect(created.pointsAwarded).toBe(0);
  });

  it("awards zero points for a correct answer that arrives after the time limit's grace window", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);
    vi.setSystemTime(new Date(NOW.getTime() + 22_000));

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.pointsAwarded).toBe(0);
  });

  it("rejects an out-of-range option index", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "9" }),
    );

    expect(result.ok).toBe(false);
    expect(db.liveQuizAnswer.create).not.toHaveBeenCalled();
  });

  it("scores off a question's speedTiers instead of the decay formula when set", async () => {
    const tieredQuestions = [
      { ...QUESTIONS[0], speedTiers: [{ seconds: 3, points: 5 }, { seconds: 5, points: 3 }, { seconds: 10, points: 1 }] },
      QUESTIONS[1],
    ];
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ liveQuiz: { questions: tieredQuestions, defaultTimeLimitSeconds: 20, defaultPoints: 1000 } }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);
    vi.setSystemTime(new Date(NOW.getTime() + 4000));

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.pointsAwarded).toBe(3);
  });

  it("scores zero off speedTiers once the answer is slower than every tier", async () => {
    const tieredQuestions = [
      { ...QUESTIONS[0], speedTiers: [{ seconds: 3, points: 5 }] },
      QUESTIONS[1],
    ];
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ liveQuiz: { questions: tieredQuestions, defaultTimeLimitSeconds: 20, defaultPoints: 1000 } }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);
    vi.setSystemTime(new Date(NOW.getTime() + 6000));

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(true);
    expect(db.liveQuizAnswer.create.mock.calls[0][0].data.pointsAwarded).toBe(0);
  });

  it("deducts points for a wrong answer on a Challenging question", async () => {
    const challengingQuestions = [{ ...QUESTIONS[0], challenging: true, deductPoints: 20 }, QUESTIONS[1]];
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ liveQuiz: { questions: challengingQuestions, defaultTimeLimitSeconds: 20, defaultPoints: 1000 } }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 50 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "0" }),
    );

    expect(result.ok).toBe(true);
    expect(db.liveQuizAnswer.create.mock.calls[0][0].data.pointsAwarded).toBe(-20);
    expect(db.liveQuizParticipant.update).toHaveBeenCalledWith({
      where: { id: "participant-1" },
      data: { totalScore: 30 },
    });
  });

  it("floors a Challenging deduction at zero rather than going negative", async () => {
    const challengingQuestions = [{ ...QUESTIONS[0], challenging: true, deductPoints: 20 }, QUESTIONS[1]];
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ liveQuiz: { questions: challengingQuestions, defaultTimeLimitSeconds: 20, defaultPoints: 1000 } }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 5 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "0" }),
    );

    expect(result.ok).toBe(true);
    expect(db.liveQuizParticipant.update).toHaveBeenCalledWith({
      where: { id: "participant-1" },
      data: { totalScore: 0 },
    });
  });

  it("does not deduct a Challenging question's points for a correct answer", async () => {
    const challengingQuestions = [{ ...QUESTIONS[0], challenging: true, deductPoints: 20 }, QUESTIONS[1]];
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ liveQuiz: { questions: challengingQuestions, defaultTimeLimitSeconds: 20, defaultPoints: 1000 } }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "1" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.pointsAwarded).toBeGreaterThan(0);
  });

  it("scores against the participant's own shuffled question, not the round's own deck slot, when randomizeQuestions is on", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ liveQuiz: { ...baseSession().liveQuiz, randomizeQuestions: true } }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "0" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.correct).toBe(true);
    expect(created.selectedIndex).toBe(0);
  });

  it("translates a shuffled option pick back to its real index before storing/scoring, when randomizeOptions is on", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ liveQuiz: { ...baseSession().liveQuiz, randomizeOptions: true } }),
    );
    db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
    db.liveQuizAnswer.findUnique.mockResolvedValue(null);

    const result = await submitLiveQuizAnswer(
      null,
      form({ sessionId: "session-1", questionIndex: "0", selectedIndex: "2" }),
    );

    expect(result.ok).toBe(true);
    const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
    expect(created.correct).toBe(true);
    expect(created.selectedIndex).toBe(1);
  });

  describe("multiSelect", () => {
    function baseMultiSession(overrides: Partial<Record<string, unknown>> = {}) {
      return baseSession({ liveQuiz: { ...baseSession().liveQuiz, questions: MULTI_QUESTIONS }, ...overrides });
    }

    it("scores correct only when the picked set exactly matches, none more or fewer", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseMultiSession());
      db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
      db.liveQuizAnswer.findUnique.mockResolvedValue(null);

      const result = await submitLiveQuizAnswer(
        null,
        form({ sessionId: "session-1", questionIndex: "0", selectedIndexes: "[0,2]" }),
      );

      expect(result.ok).toBe(true);
      const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
      expect(created.correct).toBe(true);
      expect(created.selectedIndex).toBeNull();
      expect(created.selectedIndexes).toEqual([0, 2]);
    });

    it("scores wrong when missing one of the correct options", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseMultiSession());
      db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
      db.liveQuizAnswer.findUnique.mockResolvedValue(null);

      const result = await submitLiveQuizAnswer(
        null,
        form({ sessionId: "session-1", questionIndex: "0", selectedIndexes: "[0]" }),
      );

      expect(result.ok).toBe(true);
      expect(db.liveQuizAnswer.create.mock.calls[0][0].data.correct).toBe(false);
    });

    it("scores wrong when it includes an extra, incorrect option", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseMultiSession());
      db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
      db.liveQuizAnswer.findUnique.mockResolvedValue(null);

      const result = await submitLiveQuizAnswer(
        null,
        form({ sessionId: "session-1", questionIndex: "0", selectedIndexes: "[0,1,2]" }),
      );

      expect(result.ok).toBe(true);
      expect(db.liveQuizAnswer.create.mock.calls[0][0].data.correct).toBe(false);
    });

    it("rejects a malformed selectedIndexes payload", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseMultiSession());
      db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
      db.liveQuizAnswer.findUnique.mockResolvedValue(null);

      const result = await submitLiveQuizAnswer(
        null,
        form({ sessionId: "session-1", questionIndex: "0", selectedIndexes: "not json" }),
      );

      expect(result.ok).toBe(false);
      expect(db.liveQuizAnswer.create).not.toHaveBeenCalled();
    });

    it("rejects an out-of-range option index inside selectedIndexes", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseMultiSession());
      db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
      db.liveQuizAnswer.findUnique.mockResolvedValue(null);

      const result = await submitLiveQuizAnswer(
        null,
        form({ sessionId: "session-1", questionIndex: "0", selectedIndexes: "[0,9]" }),
      );

      expect(result.ok).toBe(false);
      expect(db.liveQuizAnswer.create).not.toHaveBeenCalled();
    });

    it("translates shuffled checkbox picks back to the deck's own indexes before storing/scoring, when randomizeOptions is on", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseMultiSession({ liveQuiz: { ...baseMultiSession().liveQuiz, randomizeOptions: true } }));
      db.liveQuizParticipant.findUnique.mockResolvedValue({ id: "participant-1", totalScore: 0 });
      db.liveQuizAnswer.findUnique.mockResolvedValue(null);

      const result = await submitLiveQuizAnswer(
        null,
        form({ sessionId: "session-1", questionIndex: "0", selectedIndexes: "[0,3]" }),
      );

      expect(result.ok).toBe(true);
      const created = db.liveQuizAnswer.create.mock.calls[0][0].data;
      expect(created.correct).toBe(true);
      expect(created.selectedIndexes.slice().sort()).toEqual([0, 2]);
    });
  });
});

describe("joinLiveQuizSession", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  });

  it("refuses a student who isn't enrolled in the deck's class", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue({
      id: "session-1",
      status: "LOBBY",
      liveQuiz: { courseOfferingId: "co-1" },
    });
    db.enrolment.findFirst.mockResolvedValue(null);

    const result = await joinLiveQuizSession(null, form({ sessionId: "session-1" }));

    expect(result.ok).toBe(false);
    expect(db.liveQuizParticipant.upsert).not.toHaveBeenCalled();
  });

  it("refuses to join a session that has already ended", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue({
      id: "session-1",
      status: "ENDED",
      liveQuiz: { courseOfferingId: "co-1" },
    });

    const result = await joinLiveQuizSession(null, form({ sessionId: "session-1" }));

    expect(result.ok).toBe(false);
    expect(db.liveQuizParticipant.upsert).not.toHaveBeenCalled();
  });

  it("upserts a participant row for an enrolled student", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue({
      id: "session-1",
      status: "LOBBY",
      liveQuiz: { courseOfferingId: "co-1" },
    });
    db.enrolment.findFirst.mockResolvedValue({ id: "enrolment-1" });
    db.liveQuizParticipant.upsert.mockResolvedValue({});

    const result = await joinLiveQuizSession(null, form({ sessionId: "session-1" }));

    expect(result.ok).toBe(true);
    expect(db.liveQuizParticipant.upsert).toHaveBeenCalledWith({
      where: { sessionId_studentId: { sessionId: "session-1", studentId: "student-1" } },
      create: { sessionId: "session-1", studentId: "student-1" },
      update: {},
    });
  });
});

describe("advanceLiveQuizSession", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.courseOffering.findFirst.mockResolvedValue({ id: "co-1" });
    db.liveQuizSession.update.mockResolvedValue({});
  });

  it("moves LOBBY to QUESTION, starting the clock on question 0", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue({
      id: "session-1",
      status: "LOBBY",
      currentQuestionIndex: 0,
      liveQuiz: { courseOfferingId: "co-1", questions: QUESTIONS },
    });

    const result = await advanceLiveQuizSession(null, form({ sessionId: "session-1" }));

    expect(result.ok).toBe(true);
    const data = db.liveQuizSession.update.mock.calls[0][0].data;
    expect(data.status).toBe("QUESTION");
    expect(data.currentQuestionIndex).toBe(0);
    expect(data.questionStartedAt).toBeInstanceOf(Date);
  });

  it("moves QUESTION to REVEAL without touching the question index", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue({
      id: "session-1",
      status: "QUESTION",
      currentQuestionIndex: 0,
      liveQuiz: { courseOfferingId: "co-1", questions: QUESTIONS },
    });

    await advanceLiveQuizSession(null, form({ sessionId: "session-1" }));

    expect(db.liveQuizSession.update).toHaveBeenCalledWith({
      where: { id: "session-1" },
      data: { status: "REVEAL" },
    });
  });

  it("moves LEADERBOARD to the next question when more remain", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue({
      id: "session-1",
      status: "LEADERBOARD",
      currentQuestionIndex: 0,
      liveQuiz: { courseOfferingId: "co-1", questions: QUESTIONS },
    });

    await advanceLiveQuizSession(null, form({ sessionId: "session-1" }));

    const data = db.liveQuizSession.update.mock.calls[0][0].data;
    expect(data.status).toBe("QUESTION");
    expect(data.currentQuestionIndex).toBe(1);
  });

  it("ends the session from LEADERBOARD once every question has been asked", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue({
      id: "session-1",
      status: "LEADERBOARD",
      currentQuestionIndex: QUESTIONS.length - 1,
      liveQuiz: { courseOfferingId: "co-1", questions: QUESTIONS },
    });

    await advanceLiveQuizSession(null, form({ sessionId: "session-1" }));

    const data = db.liveQuizSession.update.mock.calls[0][0].data;
    expect(data.status).toBe("ENDED");
    expect(data.endedAt).toBeInstanceOf(Date);
  });
});

describe("getLiveQuizSessionState", () => {
  const NOW = new Date("2026-08-19T10:00:00.000Z");

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.liveQuizAnswer.findMany.mockResolvedValue([]);
    db.liveQuizAnswer.groupBy.mockResolvedValue([]);
    db.liveQuizSession.update.mockResolvedValue({});
    db.enrolment.findFirst.mockResolvedValue({ id: "enrolment-1" });
    db.courseOffering.findFirst.mockResolvedValue({ id: "co-1" });
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  function baseSession(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      id: "session-1",
      status: "QUESTION",
      currentQuestionIndex: 0,
      questionStartedAt: NOW,
      startedAt: NOW,
      participants: [],
      liveQuiz: {
        courseOfferingId: "co-1",
        questions: QUESTIONS,
        defaultTimeLimitSeconds: 20,
        defaultPoints: 1000,
        totalMarks: null,
        quizTimeLimitMinutes: 3,
      },
      ...overrides,
    };
  }

  describe("who may read a session", () => {
    it("refuses a student who is not enrolled in the class", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
      db.enrolment.findFirst.mockResolvedValue(null);

      await expect(getLiveQuizSessionState("session-1", sessionUser("STUDENT"))).rejects.toThrow(
        /not on your timetable/i,
      );
    });

    it("lets an enrolled student read it", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
      db.enrolment.findFirst.mockResolvedValue({ id: "enrolment-1" });

      const state = await getLiveQuizSessionState("session-1", sessionUser("STUDENT"));

      expect(state.status).toBe("QUESTION");
      expect(db.enrolment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ courseOfferingId: "co-1", status: "ACTIVE" }),
        }),
      );
    });

    it("refuses a tutor who does not own the class", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseSession());
      db.courseOffering.findFirst.mockResolvedValue(null);

      await expect(getLiveQuizSessionState("session-1", sessionUser("TUTOR"))).rejects.toThrow();
    });

    it("authorizes before auto-advance can write, so an outsider cannot end a session", async () => {
      const startedAt = new Date(NOW.getTime() - 3 * 60_000 - 1000);
      db.liveQuizSession.findUnique.mockResolvedValue(baseSession({ startedAt }));
      db.enrolment.findFirst.mockResolvedValue(null);

      await expect(getLiveQuizSessionState("session-1", sessionUser("STUDENT"))).rejects.toThrow();

      expect(db.liveQuizSession.update).not.toHaveBeenCalled();
      expect(db.liveQuizSession.updateMany).not.toHaveBeenCalled();
    });
  });

  it("force-ends the session once the whole-quiz cap has elapsed", async () => {
    const startedAt = new Date(NOW.getTime() - 3 * 60_000 - 1000);
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession({ startedAt }));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("ENDED");
    expect(db.liveQuizSession.update).toHaveBeenCalledWith({
      where: { id: "session-1" },
      data: { status: "ENDED", endedAt: expect.any(Date) },
    });
  });

  it("does not touch a session that's still within its whole-quiz cap", async () => {
    const startedAt = new Date(NOW.getTime() - 60_000);
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession({ startedAt }));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("QUESTION");
    expect(db.liveQuizSession.update).not.toHaveBeenCalled();
  });

  it("never force-ends a deck with no whole-quiz cap set", async () => {
    const startedAt = new Date(NOW.getTime() - 60 * 60_000);
    db.liveQuizSession.findUnique.mockResolvedValue(
      baseSession({ startedAt, liveQuiz: { ...baseSession().liveQuiz, quizTimeLimitMinutes: null } }),
    );

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("QUESTION");
    expect(db.liveQuizSession.update).not.toHaveBeenCalled();
  });

  it("leaves an already-ENDED session alone", async () => {
    const startedAt = new Date(NOW.getTime() - 10 * 60_000);
    db.liveQuizSession.findUnique.mockResolvedValue(baseSession({ status: "ENDED", startedAt }));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("ENDED");
    expect(db.liveQuizSession.update).not.toHaveBeenCalled();
  });

  describe("question.explanation", () => {
    const questionsWithExplanation = [
      { ...QUESTIONS[0], explanation: "CO2 is carbon dioxide." },
      QUESTIONS[1],
    ];

    it("hides it from a student before REVEAL, same gating as correctIndex", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({ liveQuiz: { ...baseSession().liveQuiz, questions: questionsWithExplanation } }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("STUDENT"));

      expect(state.question?.explanation).toBeNull();
    });

    it("reveals it to a student once the question reaches REVEAL", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          status: "REVEAL",
          phaseStartedAt: NOW,
          liveQuiz: { ...baseSession().liveQuiz, questions: questionsWithExplanation },
        }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("STUDENT"));

      expect(state.question?.explanation).toBe("CO2 is carbon dioxide.");
    });

    it("is always visible to the host, even before REVEAL", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({ liveQuiz: { ...baseSession().liveQuiz, questions: questionsWithExplanation } }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.question?.explanation).toBe("CO2 is carbon dioxide.");
    });

    it("falls back to null when the question has no explanation set", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseSession({ status: "REVEAL", phaseStartedAt: NOW }));

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.question?.explanation).toBeNull();
    });
  });

  describe("late joiner timer", () => {
    const STUDENT_USER = sessionUser("STUDENT");
    const lateJoinedAt = new Date(NOW.getTime() + 5000);

    beforeEach(() => {
      db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    });

    it("gives the late joiner their own personal countdown, not the shared one", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          participants: [
            { id: "p1", studentId: "student-1", totalScore: 0, joinedAt: lateJoinedAt, student: { user: { name: "A" } } },
          ],
        }),
      );

      const state = await getLiveQuizSessionState("session-1", STUDENT_USER);

      expect(state.questionStartedAt).toBe(lateJoinedAt.toISOString());
      expect(state.question?.timeLimitSeconds).toBe(20);
    });

    it("extends the shared countdown for an already-present student when someone else joins late", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          participants: [
            { id: "p1", studentId: "student-1", totalScore: 0, joinedAt: NOW, student: { user: { name: "A" } } },
            { id: "p2", studentId: "student-2", totalScore: 0, joinedAt: lateJoinedAt, student: { user: { name: "B" } } },
          ],
        }),
      );

      const state = await getLiveQuizSessionState("session-1", STUDENT_USER);

      expect(state.questionStartedAt).toBe(NOW.toISOString());
      expect(state.question?.timeLimitSeconds).toBe(25);
    });

    it("extends the shared countdown for the host too", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          participants: [
            { id: "p2", studentId: "student-2", totalScore: 0, joinedAt: lateJoinedAt, student: { user: { name: "B" } } },
          ],
        }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.questionStartedAt).toBe(NOW.toISOString());
      expect(state.question?.timeLimitSeconds).toBe(25);
    });

    it("never treats a participant who joined before the question started as late, even reconnecting mid-question", async () => {
      const joinedBeforeQuestion = new Date(NOW.getTime() - 60_000);
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          participants: [
            {
              id: "p1",
              studentId: "student-1",
              totalScore: 0,
              joinedAt: joinedBeforeQuestion,
              student: { user: { name: "A" } },
            },
          ],
        }),
      );

      const state = await getLiveQuizSessionState("session-1", STUDENT_USER);

      expect(state.questionStartedAt).toBe(NOW.toISOString());
      expect(state.question?.timeLimitSeconds).toBe(20);
    });
  });

  describe("questionStats", () => {
    function participant(id: string) {
      return { id, studentId: id, totalScore: 0, joinedAt: NOW, student: { user: { name: id } } };
    }

    it("ranks questions most-missed first for the host once the session has ended", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          status: "ENDED",
          participants: [participant("p1"), participant("p2"), participant("p3")],
        }),
      );
      db.liveQuizAnswer.groupBy.mockResolvedValue([
        { questionIndex: 0, correct: true, _count: { _all: 2 } },
        { questionIndex: 0, correct: false, _count: { _all: 1 } },
        { questionIndex: 1, correct: true, _count: { _all: 1 } },
        { questionIndex: 1, correct: false, _count: { _all: 1 } },
      ]);

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.questionStats).toEqual([
        { questionIndex: 1, prompt: QUESTIONS[1].prompt, explanation: null, correctCount: 1, wrongCount: 1, timedOutCount: 1, missedCount: 2 },
        { questionIndex: 0, prompt: QUESTIONS[0].prompt, explanation: null, correctCount: 2, wrongCount: 1, timedOutCount: 0, missedCount: 1 },
      ]);
    });

    it("is null before the session has ended, even for the host", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({ status: "REVEAL", phaseStartedAt: NOW, participants: [participant("p1")] }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.questionStats).toBeNull();
      expect(db.liveQuizAnswer.groupBy).not.toHaveBeenCalled();
    });

    it("is never exposed to a student viewer, even once ended", async () => {
      db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({ status: "ENDED", participants: [participant("student-1")] }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("STUDENT"));

      expect(state.questionStats).toBeNull();
    });

    it("labels a randomized deck's rows by round instead of a (meaningless, per-student) prompt", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          status: "ENDED",
          participants: [participant("p1")],
          liveQuiz: { ...baseSession().liveQuiz, randomizeQuestions: true },
        }),
      );
      db.liveQuizAnswer.groupBy.mockResolvedValue([{ questionIndex: 0, correct: true, _count: { _all: 1 } }]);

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.questionStats?.every((s) => s.prompt === null)).toBe(true);
    });
  });

  describe("randomize", () => {
    const STUDENT_USER = sessionUser("STUDENT");
    const oneParticipant = [
      { id: "participant-1", studentId: "student-1", totalScore: 0, joinedAt: NOW, student: { user: { name: "A" } } },
    ];

    beforeEach(() => {
      db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    });

    it("hides live question content from the host once randomizeQuestions is on", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({ liveQuiz: { ...baseSession().liveQuiz, randomizeQuestions: true } }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.question?.contentHidden).toBe(true);
      expect(state.question?.prompt).toBe("");
      expect(state.question?.options).toEqual([]);
      expect(state.question?.correctIndex).toBeNull();
      expect(state.question?.timeLimitSeconds).toBe(20);
    });

    it("still shows the host normal question content when only randomizeOptions is on", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({ liveQuiz: { ...baseSession().liveQuiz, randomizeOptions: true } }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.question?.contentHidden).toBe(false);
      expect(state.question?.prompt).toBe(QUESTIONS[0].prompt);
      expect(state.question?.options).toEqual(QUESTIONS[0].options);
    });

    it("gives a student their own shuffled question, not the round's own deck slot, when randomizeQuestions is on", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          participants: oneParticipant,
          liveQuiz: { ...baseSession().liveQuiz, randomizeQuestions: true },
        }),
      );

      const state = await getLiveQuizSessionState("session-1", STUDENT_USER);

      expect(state.question?.prompt).toBe(QUESTIONS[1].prompt);
      expect(state.question?.options).toEqual(QUESTIONS[1].options);
      expect(state.question?.contentHidden).toBe(false);
    });

    it("gives a student their own shuffled option order when randomizeOptions is on", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          participants: oneParticipant,
          liveQuiz: { ...baseSession().liveQuiz, randomizeOptions: true },
        }),
      );

      const state = await getLiveQuizSessionState("session-1", STUDENT_USER);

      expect(state.question?.options).toEqual(["5", "3", "4"]);
    });

    it("translates the revealed correct answer into the student's own shuffled position", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          status: "REVEAL",
          phaseStartedAt: NOW,
          participants: oneParticipant,
          liveQuiz: { ...baseSession().liveQuiz, randomizeOptions: true },
        }),
      );

      const state = await getLiveQuizSessionState("session-1", STUDENT_USER);

      expect(state.question?.correctIndex).toBe(2);
      expect(state.question?.options?.[state.question.correctIndex!]).toBe("4");
    });

    it("gives the host an aggregate correct/not-correct count on REVEAL when content is hidden", async () => {
      db.liveQuizAnswer.findMany.mockResolvedValue([
        { participantId: "p1", selectedIndex: 0, correct: true },
        { participantId: "p2", selectedIndex: 1, correct: false },
      ]);
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseSession({
          status: "REVEAL",
          phaseStartedAt: NOW,
          participants: [
            { id: "p1", studentId: "s1", totalScore: 0, joinedAt: NOW, student: { user: { name: "A" } } },
            { id: "p2", studentId: "s2", totalScore: 0, joinedAt: NOW, student: { user: { name: "B" } } },
            { id: "p3", studentId: "s3", totalScore: 0, joinedAt: NOW, student: { user: { name: "C" } } },
          ],
          liveQuiz: { ...baseSession().liveQuiz, randomizeQuestions: true },
        }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.question?.contentHidden).toBe(true);
      expect(state.question?.correctCount).toBe(1);
      expect(state.question?.notCorrectCount).toBe(2);
      expect(state.answerDistribution).toBeNull();
    });
  });

  describe("multiSelect", () => {
    const STUDENT_USER = sessionUser("STUDENT");

    function baseMultiSession(overrides: Partial<Record<string, unknown>> = {}) {
      return baseSession({ liveQuiz: { ...baseSession().liveQuiz, questions: MULTI_QUESTIONS }, ...overrides });
    }

    it("is known up front (never reveal-gated), so a student can render checkboxes before answering", async () => {
      db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
      db.liveQuizSession.findUnique.mockResolvedValue(baseMultiSession());

      const state = await getLiveQuizSessionState("session-1", STUDENT_USER);

      expect(state.question?.multiSelect).toBe(true);
      expect(state.question?.correctIndexes).toBeNull();
    });

    it("reveals the full correct set to the host once revealed", async () => {
      db.liveQuizSession.findUnique.mockResolvedValue(baseMultiSession({ status: "REVEAL", phaseStartedAt: NOW }));

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.question?.correctIndexes).toEqual([0, 2]);
    });

    it("tallies the distribution by inclusion, so one multiSelect answer counts toward every option it picked", async () => {
      db.liveQuizAnswer.findMany.mockResolvedValue([
        { participantId: "p1", selectedIndex: null, selectedIndexes: [0, 2], correct: true },
        { participantId: "p2", selectedIndex: null, selectedIndexes: [0, 1], correct: false },
      ]);
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseMultiSession({
          status: "REVEAL",
          phaseStartedAt: NOW,
          participants: [
            { id: "p1", studentId: "s1", totalScore: 0, joinedAt: NOW, student: { user: { name: "A" } } },
            { id: "p2", studentId: "s2", totalScore: 0, joinedAt: NOW, student: { user: { name: "B" } } },
          ],
        }),
      );

      const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

      expect(state.answerDistribution).toEqual([2, 1, 1, 0]);
    });

    it("gives a student their own picks and the correct set translated into their own shuffled positions", async () => {
      db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
      db.liveQuizAnswer.findMany.mockResolvedValue([
        { participantId: "participant-1", selectedIndex: null, selectedIndexes: [0, 2], correct: true },
      ]);
      db.liveQuizSession.findUnique.mockResolvedValue(
        baseMultiSession({
          status: "REVEAL",
          phaseStartedAt: NOW,
          participants: [
            {
              id: "participant-1",
              studentId: "student-1",
              totalScore: 0,
              joinedAt: NOW,
              student: { user: { name: "A" } },
            },
          ],
          liveQuiz: { ...baseMultiSession().liveQuiz, randomizeOptions: true },
        }),
      );

      const state = await getLiveQuizSessionState("session-1", STUDENT_USER);

      expect(state.question?.correctIndexes?.slice().sort()).toEqual([0, 3]);
      expect(state.self?.myAnswerIndexes.slice().sort()).toEqual([0, 3]);
      expect(state.self?.myAnswerCorrect).toBe(true);
    });
  });
});

describe("getLiveQuizSessionState — auto-advance", () => {
  const NOW = new Date("2026-08-19T10:00:00.000Z");

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.liveQuizAnswer.findMany.mockResolvedValue([]);
    db.liveQuizAnswer.count.mockResolvedValue(0);
    db.liveQuizParticipant.count.mockResolvedValue(0);
    db.liveQuizSession.updateMany.mockResolvedValue({ count: 1 });
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  function autoSession(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      id: "session-1",
      status: "QUESTION",
      currentQuestionIndex: 0,
      questionStartedAt: NOW,
      phaseStartedAt: null,
      startedAt: NOW,
      participants: [],
      liveQuiz: {
        courseOfferingId: "co-1",
        questions: QUESTIONS,
        defaultTimeLimitSeconds: 20,
        defaultPoints: 1000,
        totalMarks: null,
        quizTimeLimitMinutes: null,
        autoAdvance: true,
      },
      ...overrides,
    };
  }

  it("advances QUESTION to REVEAL once the time limit elapses", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(autoSession());
    vi.setSystemTime(new Date(NOW.getTime() + 20_000));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("REVEAL");
    expect(db.liveQuizSession.updateMany).toHaveBeenCalledWith({
      where: { id: "session-1", status: "QUESTION" },
      data: { status: "REVEAL", phaseStartedAt: expect.any(Date) },
    });
  });

  it("does not advance past the base time limit while a late joiner is still inside their own extended window", async () => {
    const lateJoinedAt = new Date(NOW.getTime() + 15_000);
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({
        participants: [
          { id: "p1", studentId: "s1", totalScore: 0, joinedAt: lateJoinedAt, student: { user: { name: "A" } } },
        ],
      }),
    );
    db.liveQuizAnswer.count.mockResolvedValue(0);
    db.liveQuizParticipant.count.mockResolvedValue(1);
    vi.setSystemTime(new Date(NOW.getTime() + 25_000));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("QUESTION");
    expect(db.liveQuizSession.updateMany).not.toHaveBeenCalled();
  });

  it("advances once the late joiner's own extended window also elapses", async () => {
    const lateJoinedAt = new Date(NOW.getTime() + 15_000);
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({
        participants: [
          { id: "p1", studentId: "s1", totalScore: 0, joinedAt: lateJoinedAt, student: { user: { name: "A" } } },
        ],
      }),
    );
    db.liveQuizAnswer.count.mockResolvedValue(0);
    db.liveQuizParticipant.count.mockResolvedValue(1);
    vi.setSystemTime(new Date(NOW.getTime() + 35_000));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("REVEAL");
  });

  it("advances QUESTION to REVEAL early once every joined participant has answered", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({ participants: [{ id: "p1", studentId: "s1", totalScore: 0, student: { user: { name: "A" } } }] }),
    );
    db.liveQuizAnswer.count.mockResolvedValue(1);
    db.liveQuizParticipant.count.mockResolvedValue(1);
    vi.setSystemTime(new Date(NOW.getTime() + 3000));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("REVEAL");
  });

  it("leaves QUESTION alone before time's up when not everyone has answered", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({ participants: [{ id: "p1", studentId: "s1", totalScore: 0, student: { user: { name: "A" } } }] }),
    );
    db.liveQuizAnswer.count.mockResolvedValue(0);
    db.liveQuizParticipant.count.mockResolvedValue(1);
    vi.setSystemTime(new Date(NOW.getTime() + 3000));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("QUESTION");
    expect(db.liveQuizSession.updateMany).not.toHaveBeenCalled();
  });

  it("advances REVEAL to a TRANSITION interstitial for the next question after 3s", async () => {
    const phaseStartedAt = new Date(NOW.getTime() - 3000);
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({ status: "REVEAL", phaseStartedAt, currentQuestionIndex: 0 }),
    );

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("TRANSITION");
    expect(state.currentQuestionIndex).toBe(1);
    expect(db.liveQuizSession.updateMany).toHaveBeenCalledWith({
      where: { id: "session-1", status: "REVEAL" },
      data: { status: "TRANSITION", currentQuestionIndex: 1, phaseStartedAt: expect.any(Date) },
    });
  });

  it("ends the session instead of transitioning once REVEAL was on the last question", async () => {
    const phaseStartedAt = new Date(NOW.getTime() - 3000);
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({ status: "REVEAL", phaseStartedAt, currentQuestionIndex: QUESTIONS.length - 1 }),
    );

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("ENDED");
    expect(db.liveQuizSession.updateMany).toHaveBeenCalledWith({
      where: { id: "session-1", status: "REVEAL" },
      data: { status: "ENDED", endedAt: expect.any(Date) },
    });
  });

  it("does not advance REVEAL before its 3s hold has elapsed", async () => {
    const phaseStartedAt = new Date(NOW.getTime() - 1000);
    db.liveQuizSession.findUnique.mockResolvedValue(autoSession({ status: "REVEAL", phaseStartedAt }));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("REVEAL");
    expect(db.liveQuizSession.updateMany).not.toHaveBeenCalled();
  });

  it("advances TRANSITION to QUESTION, restarting the clock, after 2s", async () => {
    const phaseStartedAt = new Date(NOW.getTime() - 2000);
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({ status: "TRANSITION", phaseStartedAt, currentQuestionIndex: 1 }),
    );

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("QUESTION");
    expect(db.liveQuizSession.updateMany).toHaveBeenCalledWith({
      where: { id: "session-1", status: "TRANSITION" },
      data: { status: "QUESTION", questionStartedAt: expect.any(Date), phaseStartedAt: expect.any(Date) },
    });
  });

  it("hides the question's content while in TRANSITION even though the index already points at it", async () => {
    const phaseStartedAt = new Date(NOW.getTime() - 500);
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({ status: "TRANSITION", phaseStartedAt, currentQuestionIndex: 1 }),
    );

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("TRANSITION");
    expect(state.question).toBeNull();
  });

  it("never auto-transitions a deck with autoAdvance off, no matter how much time has passed", async () => {
    db.liveQuizSession.findUnique.mockResolvedValue(
      autoSession({ liveQuiz: { ...autoSession().liveQuiz, autoAdvance: false } }),
    );
    vi.setSystemTime(new Date(NOW.getTime() + 60_000));

    const state = await getLiveQuizSessionState("session-1", sessionUser("ADMIN"));

    expect(state.status).toBe("QUESTION");
    expect(db.liveQuizSession.updateMany).not.toHaveBeenCalled();
  });
});
