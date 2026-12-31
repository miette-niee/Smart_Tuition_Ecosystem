import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { requestReplacement, reviewReplacementRequest } =
  await import("@/services/actions/replacement");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const REQUEST = {
  approvalRequestId: "req-1",
  originalSessionId: "sess-1",
  proposedDate: new Date("2026-08-12T00:00:00Z"),
  proposedStartTime: 16 * 60,
  proposedEndTime: 17 * 60 + 30,
  proposedRoomId: null,
  approvalRequest: { status: "PENDING" },
  originalSession: {
    id: "sess-1",
    courseOfferingId: "off-1",
    courseOffering: { id: "off-1", tutorId: "tutor-1", roomId: "R101" },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
  db.holiday.findUnique.mockResolvedValue(null);
  db.replacementClassDetail.findMany.mockResolvedValue([]);
  db.room.findUnique.mockResolvedValue({ name: "R101" });
});

describe("reviewReplacementRequest — 6.2.4", () => {
  it("cancels the original and creates the replacement in one transaction", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue(REQUEST);
    db.classSession.findFirst.mockResolvedValue(null);
    db.classSession.findMany.mockResolvedValue([]);

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(true);
    expect(db.$transaction).toHaveBeenCalledOnce();

    expect(db.classSession.update).toHaveBeenCalled();
    expect(db.classSession.update.mock.calls[0][0].data.status).toBe(
      "CANCELLED",
    );

    const created = db.classSession.create.mock.calls[0][0].data;
    expect(created.courseOfferingId).toBe("off-1");
    expect(created.replacementForSessionId).toBe("sess-1");
    expect(created.startTime).toBe(REQUEST.proposedStartTime);
  });

  it("refuses when the class already has a session on the proposed date", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue(REQUEST);
    db.classSession.findFirst.mockResolvedValue({ id: "already-there" });

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("already has a session");
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses when the same tutor is already teaching an overlapping class elsewhere at that time", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue(REQUEST);
    db.classSession.findFirst.mockResolvedValue(null);
    db.classSession.findMany.mockResolvedValue([
      {
        startTime: 16 * 60 + 30,
        endTime: 17 * 60,
        roomId: null,
        courseOffering: {
          roomId: "R202",
          tutorId: "tutor-1",
          subject: { name: "Add Maths" },
          tutor: { user: { name: "Mr. Tan" } },
        },
      },
    ]);

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Mr. Tan");
      expect(result.error).toContain("Add Maths");
    }
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses when the room is already booked by a different tutor at that time", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue(REQUEST);
    db.classSession.findFirst.mockResolvedValue(null);
    db.classSession.findMany.mockResolvedValue([
      {
        startTime: 16 * 60 + 30,
        endTime: 17 * 60,
        roomId: null,
        courseOffering: {
          roomId: "R101",
          tutorId: "tutor-2",
          subject: { name: "Biology" },
          tutor: { user: { name: "Ms. Lee" } },
        },
      },
    ]);
    db.room.findUnique.mockResolvedValue({ name: "R101" });

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("R101");
      expect(result.error).toContain("Biology");
    }
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("does not report a false room clash when the class itself has no assigned room", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue({
      ...REQUEST,
      originalSession: {
        ...REQUEST.originalSession,
        courseOffering: { id: "off-1", tutorId: "tutor-1", roomId: null },
      },
    });
    db.classSession.findFirst.mockResolvedValue(null);
    db.classSession.findMany.mockResolvedValue([
      {
        startTime: 16 * 60 + 30,
        endTime: 17 * 60,
        roomId: null,
        courseOffering: {
          roomId: null,
          tutorId: "tutor-9",
          subject: { name: "History" },
          tutor: { user: { name: "Mr. Wong" } },
        },
      },
    ]);

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(true);
    expect(db.$transaction).toHaveBeenCalledOnce();
  });

  it("rejecting touches no sessions", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue(REQUEST);
    db.approvalRequest.update.mockResolvedValue({});

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "REJECTED" }),
    );

    expect(result.ok).toBe(true);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.classSession.create).not.toHaveBeenCalled();
  });

  it("refuses to review an already-decided request", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue({
      ...REQUEST,
      approvalRequest: { status: "APPROVED" },
    });

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "REJECTED" }),
    );

    expect(result.ok).toBe(false);
  });

  it("is admin-only — a tutor cannot approve their own request", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("requestReplacement", () => {
  const VALID = {
    originalSessionId: "sess-1",
    proposedDate: "2026-08-12",
    proposedStartTime: "16:00",
    proposedEndTime: "17:30",
  };

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.classSession.findUnique.mockResolvedValue({
      id: "sess-1",
      courseOfferingId: "off-1",
    });
    db.courseOffering.findFirst.mockResolvedValue({ id: "off-1" });
  });

  it("raises a request against a session the tutor owns", async () => {
    db.replacementClassDetail.findFirst.mockResolvedValue(null);
    db.approvalRequest.create.mockResolvedValue({ id: "req-1" });
    db.replacementClassDetail.create.mockResolvedValue({});

    const result = await requestReplacement(null, form(VALID));

    expect(result.ok).toBe(true);
    expect(db.approvalRequest.create).toHaveBeenCalledOnce();
    expect(
      db.approvalRequest.create.mock.calls[0][0].data.replacementClassDetails.create,
    ).toMatchObject({ originalSessionId: "sess-1" });
  });

  it("refuses a second pending request for the same session", async () => {
    db.replacementClassDetail.findFirst.mockResolvedValue({ id: "existing" });

    const result = await requestReplacement(null, form(VALID));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("already awaiting");
    expect(db.replacementClassDetail.create).not.toHaveBeenCalled();
  });

  it("rejects an end time before the start", async () => {
    const result = await requestReplacement(
      null,
      form({ ...VALID, proposedStartTime: "18:00", proposedEndTime: "17:00" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.proposedEndTime).toBeTruthy();
  });

  it("stops a student asking about a class they are not enrolled in", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: sessionUser("STUDENT"),
    } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.enrolment.findFirst.mockResolvedValue(null);

    const result = await requestReplacement(null, form(VALID));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("not on your timetable");
    expect(db.replacementClassDetail.create).not.toHaveBeenCalled();
  });

  it("refuses a proposed date that falls on a Sunday", async () => {
    db.replacementClassDetail.findFirst.mockResolvedValue(null);

    const result = await requestReplacement(
      null,
      form({ ...VALID, proposedDate: "2026-08-16" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.proposedDate).toContain("Sunday");
    expect(db.replacementClassDetail.create).not.toHaveBeenCalled();
  });

  it("refuses a proposed date marked as a holiday", async () => {
    db.replacementClassDetail.findFirst.mockResolvedValue(null);
    db.holiday.findUnique.mockResolvedValue({ label: "Hari Raya" });

    const result = await requestReplacement(null, form(VALID));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.proposedDate).toContain("Hari Raya");
    expect(db.replacementClassDetail.create).not.toHaveBeenCalled();
  });
});

describe("reviewReplacementRequest — holidays and competing requests", () => {
  it("refuses to approve onto a date marked as a holiday", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue(REQUEST);
    db.holiday.findUnique.mockResolvedValue({ label: "Hari Raya" });

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Hari Raya");
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("auto-rejects another pending request competing for the same tutor and time", async () => {
    db.replacementClassDetail.findUnique.mockResolvedValue(REQUEST);
    db.classSession.findFirst.mockResolvedValue(null);
    db.classSession.findMany.mockResolvedValue([]);
    db.replacementClassDetail.findMany.mockResolvedValue([
      { approvalRequestId: "req-2" },
    ]);

    const result = await reviewReplacementRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.message).toContain("auto-rejected");
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.approvalRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["req-2"] } },
        data: expect.objectContaining({ status: "REJECTED" }),
      }),
    );
  });
});
