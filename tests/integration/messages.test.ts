import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { sendMessage } = await import("@/services/actions/messages");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const NEW_THREAD = {
  studentId: "student-1",
  tutorId: "tutor-1",
  body: "Could we talk about last week's test?",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("PARENT") } as never);
  db.parentStudentLink.findFirst.mockResolvedValue({ id: "link-1" });
  db.parentProfile.findUnique.mockResolvedValue({ id: "parent-1" });
});

describe("sendMessage — starting a thread", () => {
  it("opens a thread with a tutor who teaches the child", async () => {
    db.enrolment.findFirst.mockResolvedValue({ id: "enrolment-1" });
    db.tutorProfile.findUnique.mockResolvedValue({ userId: "tutor-user-1" });
    db.conversation.findFirst.mockResolvedValue(null);
    db.conversation.create.mockResolvedValue({ id: "thread-1" });
    db.message.create.mockResolvedValue({ id: "msg-1", createdAt: new Date() });
    db.conversation.update.mockResolvedValue({});

    const result = await sendMessage(null, form(NEW_THREAD));

    expect(result.ok).toBe(true);
    expect(db.message.create.mock.calls[0][0].data.conversationId).toBe(
      "thread-1",
    );
  });

  it("refuses a tutor who does not teach the child", async () => {
    db.enrolment.findFirst.mockResolvedValue(null);

    const result = await sendMessage(null, form(NEW_THREAD));

    expect(result.ok).toBe(false);
    expect(db.conversation.create).not.toHaveBeenCalled();
    expect(db.message.create).not.toHaveBeenCalled();
  });

  it("checks the tutor against this student, not just any enrolment", async () => {
    db.enrolment.findFirst.mockResolvedValue({ id: "enrolment-1" });
    db.tutorProfile.findUnique.mockResolvedValue({ userId: "tutor-user-1" });
    db.conversation.findFirst.mockResolvedValue(null);
    db.conversation.create.mockResolvedValue({ id: "thread-1" });
    db.message.create.mockResolvedValue({ id: "msg-1", createdAt: new Date() });
    db.conversation.update.mockResolvedValue({});

    await sendMessage(null, form(NEW_THREAD));

    const where = db.enrolment.findFirst.mock.calls[0][0].where;
    expect(where.studentId).toBe("student-1");
    expect(where.status).toBe("ACTIVE");
    expect(where.courseOffering.tutorId).toBe("tutor-1");
  });

  it("refuses a parent who is not linked to the student", async () => {
    db.parentStudentLink.findFirst.mockResolvedValue(null);

    const result = await sendMessage(null, form(NEW_THREAD));

    expect(result.ok).toBe(false);
    expect(db.message.create).not.toHaveBeenCalled();
  });

  it("does not let a tutor open a thread — parents start them in v1", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.enrolment.findFirst.mockResolvedValue({ id: "enrolment-1" });

    const result = await sendMessage(null, form(NEW_THREAD));

    expect(result.ok).toBe(false);
    expect(db.conversation.create).not.toHaveBeenCalled();
  });

  it("is closed to students and drivers entirely", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);

    const result = await sendMessage(null, form(NEW_THREAD));

    expect(result.ok).toBe(false);
    expect(db.message.create).not.toHaveBeenCalled();
  });
});

describe("sendMessage — replying", () => {
  const REPLY = { ...NEW_THREAD, threadId: "thread-1" };

  it("accepts a reply from a participant", async () => {
    db.conversationParticipant.findUnique.mockResolvedValue({ id: "cp-1" });
    db.message.create.mockResolvedValue({ id: "msg-2", createdAt: new Date() });
    db.conversation.update.mockResolvedValue({});

    const result = await sendMessage(null, form(REPLY));

    expect(result.ok).toBe(true);
    expect(db.conversationParticipant.findUnique.mock.calls[0][0].where).toEqual({
      conversationId_userId: {
        conversationId: "thread-1",
        userId: sessionUser("PARENT").id,
      },
    });
  });

  it("refuses a reply to someone else's thread", async () => {
    db.conversationParticipant.findUnique.mockResolvedValue(null);
    db.conversation.findUnique.mockResolvedValue(null);

    const result = await sendMessage(null, form(REPLY));

    expect(result.ok).toBe(false);
    expect(db.message.create).not.toHaveBeenCalled();
  });

  it("rejects an empty message", async () => {
    const result = await sendMessage(null, form({ ...REPLY, body: "" }));

    expect(result.ok).toBe(false);
    expect(db.message.create).not.toHaveBeenCalled();
  });
});
