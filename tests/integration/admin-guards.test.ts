import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const {
  setUserStatus,
  createSubject,
  deleteSubject,
  updateSubject,
  saveLookupOption,
} = await import("@/services/actions/admin");
const { submitQuiz, gradeSubmission } = await import(
  "@/services/actions/coursework"
);

const db = asMock(prisma);
const SYSTEM_ADMIN_USER = sessionUser("SYSTEM_ADMIN");

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: SYSTEM_ADMIN_USER } as never);
});

describe("admin self-modification guards", () => {
  it("an admin cannot suspend their own account", async () => {
    const result = await setUserStatus(
      null,
      form({ userId: SYSTEM_ADMIN_USER.id, status: "SUSPENDED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("suspending someone else works", async () => {
    db.user.update.mockResolvedValue({});

    const result = await setUserStatus(
      null,
      form({
        userId: "00000000-0000-7000-8000-00000000dead",
        status: "SUSPENDED",
      }),
    );

    expect(result.ok).toBe(true);
    expect(db.user.update.mock.calls[0][0].data.status).toBe("SUSPENDED");
  });
});

const FORM_4 = { id: "grade-f4", code: "FORM_4", label: "Form 4", sortOrder: 4 };
const FORM_5 = { id: "grade-f5", code: "FORM_5", label: "Form 5", sortOrder: 5 };

function multiForm(fields: Record<string, string>, gradeLevelIds: string[]) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  for (const id of gradeLevelIds) data.append("gradeLevelIds", id);
  return data;
}

describe("createSubject", () => {
  it("creates one subject per ticked level, each with its own code and fee", async () => {
    db.gradeLevel.findMany.mockResolvedValue([FORM_4, FORM_5]);
    db.subject.findFirst.mockResolvedValue(null);
    db.subject.create.mockResolvedValue({});

    const form = multiForm(
      { name: "Accounting", baseCode: "acc", "fee_grade-f4": "300", "fee_grade-f5": "350" },
      [FORM_4.id, FORM_5.id],
    );

    const result = await createSubject(null, form);

    expect(result.ok).toBe(true);
    expect(db.subject.create).toHaveBeenCalledTimes(2);
    const [first, second] = db.subject.create.mock.calls.map((call) => call[0].data);
    expect(first).toMatchObject({ code: "ACC-F4", gradeLevelId: FORM_4.id, feePerTerm: 300 });
    expect(second).toMatchObject({ code: "ACC-F5", gradeLevelId: FORM_5.id, feePerTerm: 350 });
  });

  it("skips a level that already clashes but still creates the others", async () => {
    db.gradeLevel.findMany.mockResolvedValue([FORM_4, FORM_5]);
    db.subject.findFirst
      .mockResolvedValueOnce({ id: "existing", code: "ACC-F4" })
      .mockResolvedValueOnce(null);
    db.subject.create.mockResolvedValue({});

    const form = multiForm(
      { name: "Accounting", baseCode: "ACC", "fee_grade-f5": "350" },
      [FORM_4.id, FORM_5.id],
    );

    const result = await createSubject(null, form);

    expect(result.ok).toBe(true);
    expect(db.subject.create).toHaveBeenCalledOnce();
    expect(db.subject.create.mock.calls[0][0].data.gradeLevelId).toBe(FORM_5.id);
    if (result.ok) expect(result.message).toContain("Form 4");
  });

  it("refuses when every ticked level already has this subject", async () => {
    db.gradeLevel.findMany.mockResolvedValue([FORM_4]);
    db.subject.findFirst.mockResolvedValue({ id: "existing", code: "ACC-F4" });

    const form = multiForm({ name: "Accounting", baseCode: "ACC" }, [FORM_4.id]);

    const result = await createSubject(null, form);

    expect(result.ok).toBe(false);
    expect(db.subject.create).not.toHaveBeenCalled();
  });

  it("refuses when no level is ticked", async () => {
    const form = multiForm({ name: "Accounting", baseCode: "ACC" }, []);

    const result = await createSubject(null, form);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.gradeLevelIds).toBeTruthy();
    expect(db.subject.create).not.toHaveBeenCalled();
  });
});

describe("deleteSubject", () => {
  it("refuses while classes still use the subject", async () => {
    db.courseOffering.count.mockResolvedValue(3);

    const result = await deleteSubject(null, form({ id: "sub-1" }));

    expect(result.ok).toBe(false);
    expect(db.subject.delete).not.toHaveBeenCalled();
  });

  it("deletes once nothing references it", async () => {
    db.courseOffering.count.mockResolvedValue(0);
    db.subject.delete.mockResolvedValue({});

    const result = await deleteSubject(null, form({ id: "sub-1" }));

    expect(result.ok).toBe(true);
  });
});

describe("updateSubject", () => {
  const SUBJECT = { id: "sub-1", name: "Science", gradeLevelId: "grade-3" };

  beforeEach(() => {
    db.subject.findUnique.mockResolvedValue(SUBJECT);
    db.subject.findFirst.mockResolvedValue(null);
    db.subject.update.mockResolvedValue({});
    db.syllabusTopic.findMany.mockResolvedValue([]);
  });

  it("splits the syllabus textarea into one topic per line", async () => {
    const result = await updateSubject(
      null,
      form({
        id: "sub-1",
        name: "Science",
        description: "Concepts first.",
        syllabus: "Lab safety\n  Particle model  \n\nForces and motion\n",
      }),
    );

    expect(result.ok).toBe(true);
    expect(db.subject.update).toHaveBeenCalledOnce();
    expect(db.syllabusTopic.create).toHaveBeenCalledTimes(3);
  });

  it("stores an empty description as null rather than an empty string", async () => {
    await updateSubject(
      null,
      form({ id: "sub-1", name: "Science", description: "   ", syllabus: "" }),
    );

    expect(db.subject.update.mock.calls[0][0].data.description).toBeNull();
  });

  it("refuses a rename onto another subject in the same year group", async () => {
    db.subject.findFirst.mockResolvedValue({ id: "sub-2" });

    const result = await updateSubject(
      null,
      form({ id: "sub-1", name: "Mathematics", syllabus: "" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.name).toBeTruthy();
    expect(db.subject.update).not.toHaveBeenCalled();
  });

  it("rejects an absurdly long syllabus", async () => {
    const result = await updateSubject(
      null,
      form({
        id: "sub-1",
        name: "Science",
        syllabus: Array.from({ length: 41 }, (_, i) => `Topic ${i}`).join("\n"),
      }),
    );

    expect(result.ok).toBe(false);
    expect(db.subject.update).not.toHaveBeenCalled();
  });

  it("is system-admin-only", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await updateSubject(
      null,
      form({ id: "sub-1", name: "Science", syllabus: "" }),
    );

    expect(result.ok).toBe(false);
    expect(db.subject.update).not.toHaveBeenCalled();
  });

  it("a plain front-desk Admin can manage subjects too", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await updateSubject(
      null,
      form({ id: "sub-1", name: "Science", syllabus: "" }),
    );

    expect(result.ok).toBe(true);
    expect(db.subject.update).toHaveBeenCalledOnce();
  });
});

describe("saveLookupOption", () => {
  it("rejects a lower-case code", async () => {
    const result = await saveLookupOption(
      null,
      form({ table: "paymentMethod", code: "bank transfer", label: "Bank" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.code).toBeTruthy();
  });

  it("rejects a duplicate code within the same table", async () => {
    db.paymentMethod.findFirst.mockResolvedValue({ id: "existing" });

    const result = await saveLookupOption(
      null,
      form({ table: "paymentMethod", code: "CASH", label: "Cash" }),
    );

    expect(result.ok).toBe(false);
    expect(db.paymentMethod.create).not.toHaveBeenCalled();
  });

  it("rejects an unknown lookup table", async () => {
    const result = await saveLookupOption(
      null,
      form({ table: "wallets", code: "X", label: "X" }),
    );

    expect(result.ok).toBe(false);
  });
});

describe("quiz submission", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  });

  const QUIZ = {
    id: "quiz-1",
    questions: [
      { id: "q1", type: "SINGLE", prompt: "?", options: ["a", "b"], correctIndex: 0 },
      { id: "q2", type: "SINGLE", prompt: "?", options: ["a", "b"], correctIndex: 1 },
    ],
  };

  it("scores the provisional answer and stores it", async () => {
    db.quiz.findFirst.mockResolvedValue(QUIZ);
    db.quizSubmission.findFirst.mockResolvedValue(null);
    db.quizSubmission.create.mockResolvedValue({});

    const result = await submitQuiz(
      null,
      form({ quizId: "quiz-1", "q-q1": "0", "q-q2": "0" }),
    );

    expect(result.ok).toBe(true);
    const data = db.quizSubmission.create.mock.calls[0][0].data;
    expect(data.score).toBe(1);
    expect(data.maxScore).toBe(2);
  });

  it("requires every question to be answered", async () => {
    db.quiz.findFirst.mockResolvedValue(QUIZ);
    db.quizSubmission.findFirst.mockResolvedValue(null);

    const result = await submitQuiz(null, form({ quizId: "quiz-1", "q-q1": "0" }));

    expect(result.ok).toBe(false);
    expect(db.quizSubmission.create).not.toHaveBeenCalled();
  });

  it("allows only one submission unless the quiz allows retakes", async () => {
    db.quiz.findFirst.mockResolvedValue(QUIZ);
    db.quizSubmission.findFirst.mockResolvedValue({ id: "already" });

    const result = await submitQuiz(
      null,
      form({ quizId: "quiz-1", "q-q1": "0", "q-q2": "1" }),
    );

    expect(result.ok).toBe(false);
    expect(db.quizSubmission.create).not.toHaveBeenCalled();
    expect(db.quizSubmission.update).not.toHaveBeenCalled();
  });

  it("lets a retake overwrite the previous submission", async () => {
    db.quiz.findFirst.mockResolvedValue({ ...QUIZ, allowRetake: true });
    db.quizSubmission.findFirst.mockResolvedValue({ id: "already" });
    db.quizSubmission.update.mockResolvedValue({});

    const result = await submitQuiz(
      null,
      form({ quizId: "quiz-1", "q-q1": "0", "q-q2": "1" }),
    );

    expect(result.ok).toBe(true);
    const call = db.quizSubmission.update.mock.calls[0][0];
    expect(call.where).toEqual({ id: "already" });
    expect(call.data.score).toBe(2);
    expect(call.data.gradedAt).toBeNull();
  });

  it("refuses a quiz the student is not enrolled for", async () => {
    db.quiz.findFirst.mockResolvedValue(null);

    const result = await submitQuiz(
      null,
      form({ quizId: "someone-elses", "q-q1": "0" }),
    );

    expect(result.ok).toBe(false);
  });
});

describe("gradeSubmission", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.courseOffering.findFirst.mockResolvedValue({ id: "off-1" });
  });

  it("refuses a score above the maximum", async () => {
    db.quizSubmission.findUnique.mockResolvedValue({
      id: "sub-1",
      maxScore: 3,
      quiz: { courseOfferingId: "off-1" },
    });

    const result = await gradeSubmission(
      null,
      form({ submissionId: "sub-1", score: "9" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.score).toBeTruthy();
    expect(db.quizSubmission.update).not.toHaveBeenCalled();
  });

  it("stamps gradedAt when a valid score is saved", async () => {
    db.quizSubmission.findUnique.mockResolvedValue({
      id: "sub-1",
      maxScore: 3,
      quiz: { courseOfferingId: "off-1" },
    });
    db.quizSubmission.update.mockResolvedValue({});

    const result = await gradeSubmission(
      null,
      form({ submissionId: "sub-1", score: "3" }),
    );

    expect(result.ok).toBe(true);
    expect(db.quizSubmission.update.mock.calls[0][0].data.gradedAt).toBeInstanceOf(
      Date,
    );
  });
});
