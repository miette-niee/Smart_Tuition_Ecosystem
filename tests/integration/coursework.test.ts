import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/uploads", () => ({
  checkHomeworkUpload: vi.fn(),
  storeUpload: vi.fn(),
}));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const {
  createTestResult,
  submitHomework,
  unsubmitHomework,
  uploadHomeworkFile,
  removeHomeworkFile,
} = await import("@/services/actions/coursework");
const uploads = await import("@/lib/uploads");

const db = asMock(prisma);
const TUTOR = sessionUser("TUTOR");

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const RESULT = {
  studentId: "student-1",
  subjectId: "subject-1",
  testName: "Monthly Test 2",
  score: "72",
  maxScore: "100",
  date: "2026-07-20",
};

describe("createTestResult", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({ user: TUTOR } as never);
    db.enrolment.findFirst.mockResolvedValue({ id: "enrolment-1" });
    db.courseOffering.findFirst.mockResolvedValue({ id: "offering-1" });
    db.testResult.create.mockResolvedValue({});
  });

  it("records who entered the grade", async () => {
    const result = await createTestResult(null, form(RESULT));

    expect(result.ok).toBe(true);
    expect(db.testResult.create.mock.calls[0][0].data.recordedById).toBe(TUTOR.id);
  });

  it("refuses a subject the tutor does not teach this student", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);

    const result = await createTestResult(null, form(RESULT));

    expect(result.ok).toBe(false);
    expect(db.testResult.create).not.toHaveBeenCalled();
  });

  it("checks the subject, tutor and student together", async () => {
    await createTestResult(null, form(RESULT));

    const where = db.courseOffering.findFirst.mock.calls[0][0].where;
    expect(where.subjectId).toBe("subject-1");
    expect(where.tutor.userId).toBe(TUTOR.id);
    expect(where.enrolments.some).toMatchObject({
      studentId: "student-1",
      status: "ACTIVE",
    });
  });

  it("lets an admin record against any subject", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.courseOffering.findFirst.mockResolvedValue(null);

    const result = await createTestResult(null, form(RESULT));

    expect(result.ok).toBe(true);
    expect(db.courseOffering.findFirst).not.toHaveBeenCalled();
  });

  it("refuses a score above the maximum", async () => {
    const result = await createTestResult(
      null,
      form({ ...RESULT, score: "120" }),
    );

    expect(result.ok).toBe(false);
    expect(db.testResult.create).not.toHaveBeenCalled();
  });

  it("refuses a student the tutor does not teach", async () => {
    db.enrolment.findFirst.mockResolvedValue(null);

    const result = await createTestResult(null, form(RESULT));

    expect(result.ok).toBe(false);
    expect(db.testResult.create).not.toHaveBeenCalled();
  });
});

describe("submitHomework", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  });

  it("refuses homework set for a class the student is not in", async () => {
    db.homework.findFirst.mockResolvedValue(null);

    const result = await submitHomework(null, form({ homeworkId: "hw-1" }));

    expect(result.ok).toBe(false);
    expect(db.homeworkSubmission.upsert).not.toHaveBeenCalled();
  });

  it("scopes the lookup to the student's own active enrolments", async () => {
    db.homework.findFirst.mockResolvedValue({ id: "hw-1" });
    db.homeworkSubmission.upsert.mockResolvedValue({});

    await submitHomework(null, form({ homeworkId: "hw-1", note: "Done." }));

    const where = db.homework.findFirst.mock.calls[0][0].where;
    expect(where.courseOffering.enrolments.some).toMatchObject({
      studentId: "student-1",
      status: "ACTIVE",
    });
  });

  it("marks the submission SUBMITTED with a timestamp, not just upserted", async () => {
    db.homework.findFirst.mockResolvedValue({ id: "hw-1" });
    db.homeworkSubmission.upsert.mockResolvedValue({});

    await submitHomework(null, form({ homeworkId: "hw-1" }));

    const call = db.homeworkSubmission.upsert.mock.calls[0][0];
    expect(call.create.status).toBe("SUBMITTED");
    expect(call.update.status).toBe("SUBMITTED");
    expect(call.update.submittedAt).toBeInstanceOf(Date);
  });
});

describe("unsubmitHomework", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  });

  it("refuses when the tutor has locked the homework against resubmission", async () => {
    db.homework.findFirst.mockResolvedValue({ id: "hw-1", allowResubmit: false });
    db.homeworkSubmission.findUnique.mockResolvedValue({
      id: "sub-1",
      status: "SUBMITTED",
    });

    const result = await unsubmitHomework(null, form({ homeworkId: "hw-1" }));

    expect(result.ok).toBe(false);
    expect(db.homeworkSubmission.update).not.toHaveBeenCalled();
  });

  it("refuses when nothing was submitted yet", async () => {
    db.homework.findFirst.mockResolvedValue({ id: "hw-1", allowResubmit: true });
    db.homeworkSubmission.findUnique.mockResolvedValue(null);

    const result = await unsubmitHomework(null, form({ homeworkId: "hw-1" }));

    expect(result.ok).toBe(false);
    expect(db.homeworkSubmission.update).not.toHaveBeenCalled();
  });

  it("reverts a submitted homework to draft without clearing submittedAt's file", async () => {
    db.homework.findFirst.mockResolvedValue({ id: "hw-1", allowResubmit: true });
    db.homeworkSubmission.findUnique.mockResolvedValue({
      id: "sub-1",
      status: "SUBMITTED",
    });
    db.homeworkSubmission.update.mockResolvedValue({});

    const result = await unsubmitHomework(null, form({ homeworkId: "hw-1" }));

    expect(result.ok).toBe(true);
    const data = db.homeworkSubmission.update.mock.calls[0][0].data;
    expect(data.status).toBe("DRAFT");
    expect(data.submittedAt).toBeNull();
  });
});

describe("uploadHomeworkFile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  });

  function fileForm(homeworkId: string, ...files: File[]) {
    const data = form({ homeworkId });
    for (const file of files) data.append("files", file);
    return data;
  }

  it("refuses a disallowed file type", async () => {
    db.homework.findFirst.mockResolvedValue({ id: "hw-1" });
    vi.mocked(uploads.checkHomeworkUpload).mockResolvedValue(
      "Only Word, Excel, PowerPoint, PDF, CSV or image files are accepted.",
    );
    const file = new File(["x"], "virus.exe", { type: "application/octet-stream" });

    const result = await uploadHomeworkFile(null, fileForm("hw-1", file));

    expect(result.ok).toBe(false);
    expect(uploads.storeUpload).not.toHaveBeenCalled();
  });

  it("refuses to add a file once already submitted", async () => {
    db.homework.findFirst.mockResolvedValue({ id: "hw-1" });
    vi.mocked(uploads.checkHomeworkUpload).mockResolvedValue(null);
    db.homeworkSubmission.findUnique.mockResolvedValue({
      id: "sub-1",
      status: "SUBMITTED",
    });
    const file = new File(["x"], "essay.pdf", { type: "application/pdf" });

    const result = await uploadHomeworkFile(null, fileForm("hw-1", file));

    expect(result.ok).toBe(false);
    expect(uploads.storeUpload).not.toHaveBeenCalled();
  });

  it("saves each accepted file as its own attachment against a draft submission", async () => {
    db.homework.findFirst.mockResolvedValue({ id: "hw-1" });
    vi.mocked(uploads.checkHomeworkUpload).mockResolvedValue(null);
    db.homeworkSubmission.findUnique.mockResolvedValue({
      id: "sub-1",
      status: "DRAFT",
    });
    db.attachment.count.mockResolvedValue(0);
    vi.mocked(uploads.storeUpload).mockResolvedValue({
      url: "/uploads/homework/att-1.pdf",
      storageKey: "homework/att-1.pdf",
      fileName: "essay.pdf",
      ext: "pdf",
      contentType: "application/pdf",
      sizeBytes: 1,
    });
    db.attachment.create.mockResolvedValue({
      id: "att-1",
      url: "/uploads/homework/att-1.pdf",
      fileName: "essay.pdf",
    });
    const file = new File(["x"], "essay.pdf", { type: "application/pdf" });

    const result = await uploadHomeworkFile(null, fileForm("hw-1", file));

    expect(result.ok).toBe(true);
    expect(db.attachment.create.mock.calls[0][0].data).toMatchObject({
      ownerType: "HOMEWORK_SUBMISSION",
      ownerId: "sub-1",
      fileName: "essay.pdf",
      url: "/uploads/homework/att-1.pdf",
    });
  });
});

describe("removeHomeworkFile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  });

  it("refuses once the submission has already been sent in", async () => {
    db.attachment.findFirst.mockResolvedValue({ id: "att-1", ownerId: "sub-1" });
    db.homeworkSubmission.findUnique.mockResolvedValue({
      studentId: "student-1",
      status: "SUBMITTED",
    });

    const result = await removeHomeworkFile(
      null,
      form({ attachmentId: "att-1" }),
    );

    expect(result.ok).toBe(false);
    expect(db.attachment.updateMany).not.toHaveBeenCalled();
  });

  it("refuses an attachment belonging to another student", async () => {
    db.attachment.findFirst.mockResolvedValue({ id: "att-1", ownerId: "sub-1" });
    db.homeworkSubmission.findUnique.mockResolvedValue({
      studentId: "someone-else",
      status: "DRAFT",
    });

    const result = await removeHomeworkFile(
      null,
      form({ attachmentId: "att-1" }),
    );

    expect(result.ok).toBe(false);
    expect(db.attachment.updateMany).not.toHaveBeenCalled();
  });

  it("soft-deletes the attachment row on a draft submission", async () => {
    db.attachment.findFirst.mockResolvedValue({ id: "att-1", ownerId: "sub-1" });
    db.homeworkSubmission.findUnique.mockResolvedValue({
      studentId: "student-1",
      status: "DRAFT",
    });
    db.attachment.updateMany.mockResolvedValue({ count: 1 });

    const result = await removeHomeworkFile(
      null,
      form({ attachmentId: "att-1" }),
    );

    expect(result.ok).toBe(true);
    expect(db.attachment.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: "att-1", deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });
  });
});
