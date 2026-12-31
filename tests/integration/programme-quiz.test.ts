import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";
import { withoutAnswers, type QuizQuestion } from "@/services/quiz";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { checkQuizAnswer, submitProgrammeAssessment } = await import("@/services/actions/programmes");

const db = asMock(prisma);

const QUESTIONS: QuizQuestion[] = [
  { id: "one", type: "SINGLE", prompt: "1", options: ["a", "b", "c"], correctIndex: 1 },
  { id: "many", type: "MULTISELECT", prompt: "2", options: ["a", "b", "c"], correctIndices: [2, 0] },
  { id: "text", type: "TEXT", prompt: "3", correctAnswer: "Kuala Lumpur" },
  { id: "number", type: "NUMBER", prompt: "4", correctValue: 1.5 },
];

let attempt: { id: string; status: string; answers: Record<string, unknown> };

beforeEach(() => {
  vi.clearAllMocks();
  attempt = { id: "attempt-1", status: "DRAFT", answers: {} };
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
  db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  db.programmeEnrolment.findUnique.mockResolvedValue({ status: "ACTIVE" });
  db.programmeAssessment.findFirst.mockResolvedValue({ questions: QUESTIONS, lessonId: "lesson-1" });
  db.programmeAssessmentSubmission.findUniqueOrThrow.mockImplementation(async () => structuredClone(attempt));
  db.programmeAssessmentSubmission.updateMany.mockImplementation(async ({ where, data }) => {
    const unchanged = JSON.stringify(where.answers.equals) === JSON.stringify(attempt.answers);
    if (attempt.status !== where.status || !unchanged) return { count: 0 };
    attempt = { ...attempt, ...data };
    return { count: 1 };
  });
});

function check(questionId: string, selected: number[]) {
  return checkQuizAnswer("programme-1", "quiz-1", questionId, selected);
}

function submit(fields: [string, string][]) {
  const data = new FormData();
  data.append("programmeId", "programme-1");
  data.append("assessmentId", "quiz-1");
  for (const [key, value] of fields) data.append(key, value);
  return submitProgrammeAssessment(null, data);
}

const ALL_RIGHT: [string, string][] = [
  ["q-one", "1"],
  ["q-many", "0"],
  ["q-many", "2"],
  ["q-text", " kuala lumpur "],
  ["q-number", "1.5"],
];

describe("withoutAnswers", () => {
  it("keeps every correct answer off the browser", () => {
    expect(JSON.stringify(QUESTIONS.map(withoutAnswers))).not.toMatch(/correct|Kuala/);
  });
});

describe("checkQuizAnswer", () => {
  it("reveals the right answer once the student has committed to one", async () => {
    expect(await check("one", [0])).toEqual({ ok: true, selected: [0], correctIndices: [1] });
    expect(attempt.answers).toEqual({ one: 0 });
  });

  it("keeps the first answer when the same question is checked again", async () => {
    await check("one", [0]);
    expect(await check("one", [1])).toEqual({ ok: true, selected: [0], correctIndices: [1] });
    expect(attempt.answers).toEqual({ one: 0 });
  });

  it("keeps whichever of two simultaneous answers was saved first", async () => {
    const results = await Promise.all([check("one", [0]), check("one", [1])]);
    expect(results[0]).toEqual(results[1]);
  });

  it("reveals nothing for an empty or impossible answer", async () => {
    expect((await check("one", [])).ok).toBe(false);
    expect((await check("one", [9])).ok).toBe(false);
    expect(attempt.answers).toEqual({});
  });

  it("refuses finished quizzes, unknown quizzes, inactive enrolments and non-students", async () => {
    attempt.status = "SUBMITTED";
    expect((await check("one", [1])).ok).toBe(false);
    attempt.status = "DRAFT";

    db.programmeAssessment.findFirst.mockResolvedValue(null);
    expect((await check("one", [1])).ok).toBe(false);
    expect(db.programmeAssessment.findFirst.mock.calls[0][0].where.lesson).toEqual({
      status: "PUBLISHED",
      module: { level: { programmeId: "programme-1" } },
    });
    db.programmeAssessment.findFirst.mockResolvedValue({ questions: QUESTIONS, lessonId: "lesson-1" });

    db.programmeEnrolment.findUnique.mockResolvedValue({ status: "WITHDRAWN" });
    expect((await check("one", [1])).ok).toBe(false);
    db.programmeEnrolment.findUnique.mockResolvedValue({ status: "ACTIVE" });

    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    expect((await check("one", [1])).ok).toBe(false);
    expect(attempt.answers).toEqual({});
  });
});

describe("submitProgrammeAssessment", () => {
  it("scores every question type", async () => {
    expect(await submit(ALL_RIGHT)).toEqual({ ok: true, message: "Scored 4/4." });
    expect(attempt).toMatchObject({ status: "SUBMITTED", tutorFinalScore: 4, maxScoreSnapshot: 4 });
  });

  it("scores the checked answer, not one changed afterwards", async () => {
    await check("one", [0]);
    expect(await submit(ALL_RIGHT)).toEqual({ ok: true, message: "Scored 3/4." });
  });

  it("refuses unanswered questions", async () => {
    expect((await submit(ALL_RIGHT.slice(1))).ok).toBe(false);
    expect(attempt.status).toBe("DRAFT");
  });

  it("refuses a second submission", async () => {
    await submit(ALL_RIGHT);
    db.programmeProgress.create.mockClear();
    expect((await submit(ALL_RIGHT)).ok).toBe(false);
    expect(db.programmeProgress.create).not.toHaveBeenCalled();
  });

  it("refuses a quiz whose lesson is not published", async () => {
    db.programmeAssessment.findFirst.mockResolvedValue(null);
    expect((await submit(ALL_RIGHT)).ok).toBe(false);
  });
});
