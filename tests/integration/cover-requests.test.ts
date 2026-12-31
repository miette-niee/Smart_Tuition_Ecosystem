import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { applyToCover, withdrawCoverRequest, reviewCoverRequest } = await import(
  "@/services/actions/mc"
);

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const OPEN_GAP = {
  coverTutorId: null,
  leaveRequest: { requesterId: "away-user" },
  classSession: {
    date: new Date("2026-08-10T00:00:00Z"),
    startTime: 16 * 60,
    endTime: 17 * 60 + 30,
    courseOffering: { tutorId: "other-tutor" },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
  db.tutorProfile.findUnique.mockResolvedValue({ id: "tutor-1" });
});

describe("applyToCover", () => {
  it("refuses anyone who is not a tutor", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);

    const result = await applyToCover(null, form({ coverId: "cover-1" }));

    expect(result.ok).toBe(false);
    expect(db.mcCoverBidDetail.create).not.toHaveBeenCalled();
  });

  it("will not let a tutor double-book themselves", async () => {
    db.mCCover.findUnique.mockResolvedValue(OPEN_GAP);
    db.courseOffering.findFirst.mockResolvedValue({ id: "clash" });

    const result = await applyToCover(null, form({ coverId: "cover-1" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("already teach");
    expect(db.mcCoverBidDetail.create).not.toHaveBeenCalled();
  });

  it("checks the clash against the session's own weekday and time", async () => {
    db.mCCover.findUnique.mockResolvedValue(OPEN_GAP);
    db.courseOffering.findFirst.mockResolvedValue(null);
    db.mcCoverBidDetail.findUnique.mockResolvedValue(null);
    db.approvalRequest.create.mockResolvedValue({ id: "req-1" });
    db.mcCoverBidDetail.create.mockResolvedValue({});

    await applyToCover(null, form({ coverId: "cover-1" }));

    const where = db.courseOffering.findFirst.mock.calls[0][0].where;
    expect(where.dayOfWeek).toBe(1);
    expect(where.startTime).toEqual({ lt: 17 * 60 + 30 });
    expect(where.endTime).toEqual({ gt: 16 * 60 });
    expect(where.tutorId).toBe("tutor-1");
  });

  it("refuses a class somebody is already covering", async () => {
    db.mCCover.findUnique.mockResolvedValue({
      ...OPEN_GAP,
      coverTutorId: "someone-else",
    });

    const result = await applyToCover(null, form({ coverId: "cover-1" }));

    expect(result.ok).toBe(false);
    expect(db.mcCoverBidDetail.create).not.toHaveBeenCalled();
  });

  it("will not let a tutor cover their own absence", async () => {
    db.tutorProfile.findUnique.mockResolvedValue({ id: "tutor-1" });
    db.mCCover.findUnique.mockResolvedValue({
      ...OPEN_GAP,
      leaveRequest: { requesterId: sessionUser("TUTOR").id },
    });

    const result = await applyToCover(null, form({ coverId: "cover-1" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("your own leave");
  });

  it("records the offer once a tutor is genuinely free", async () => {
    db.mCCover.findUnique.mockResolvedValue(OPEN_GAP);
    db.courseOffering.findFirst.mockResolvedValue(null);
    db.mcCoverBidDetail.findUnique.mockResolvedValue(null);
    db.approvalRequest.create.mockResolvedValue({ id: "req-1" });
    db.mcCoverBidDetail.create.mockResolvedValue({});

    const result = await applyToCover(
      null,
      form({ coverId: "cover-1", note: "Happy to take it." }),
    );

    expect(result.ok).toBe(true);
    const { data } = db.approvalRequest.create.mock.calls[0][0];
    expect(data.requestKind).toBe("MC_COVER_BID");
    expect(data.mcCoverBidDetails.create).toMatchObject({
      coverId: "cover-1",
      tutorId: "tutor-1",
      note: "Happy to take it.",
    });
  });

  it("re-applying after a refusal reuses the same bid and puts them back in the running", async () => {
    db.mCCover.findUnique.mockResolvedValue(OPEN_GAP);
    db.courseOffering.findFirst.mockResolvedValue(null);
    db.mcCoverBidDetail.findUnique.mockResolvedValue({
      approvalRequestId: "existing-req",
    });
    db.approvalRequest.update.mockResolvedValue({});
    db.mcCoverBidDetail.update.mockResolvedValue({});

    const result = await applyToCover(
      null,
      form({ coverId: "cover-1", note: "Trying again." }),
    );

    expect(result.ok).toBe(true);
    expect(db.approvalRequest.update.mock.calls[0][0]).toMatchObject({
      where: { id: "existing-req" },
      data: { status: "PENDING" },
    });
    expect(db.mcCoverBidDetail.update.mock.calls[0][0]).toMatchObject({
      where: { approvalRequestId: "existing-req" },
      data: { note: "Trying again." },
    });
  });
});

describe("withdrawCoverRequest", () => {
  it("only ever deletes this tutor's own pending offer", async () => {
    db.approvalRequest.deleteMany.mockResolvedValue({ count: 1 });

    await withdrawCoverRequest(null, form({ id: "req-1" }));

    const where = db.approvalRequest.deleteMany.mock.calls[0][0].where;
    expect(where.requesterId).toBe(sessionUser("TUTOR").id);
    expect(where.status).toBe("PENDING");
    expect(where.id).toBe("req-1");
  });

  it("says so when the offer has already been decided", async () => {
    db.approvalRequest.deleteMany.mockResolvedValue({ count: 0 });

    const result = await withdrawCoverRequest(null, form({ id: "req-1" }));

    expect(result.ok).toBe(false);
  });
});

describe("reviewCoverRequest", () => {
  const PENDING = {
    coverId: "cover-1",
    tutorId: "tutor-1",
    approvalRequest: { status: "PENDING" },
    tutor: { user: { name: "Nurul Hidayah" } },
    cover: { coverTutorId: null },
  };

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
  });

  it("refuses anyone who is not an admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await reviewCoverRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("assigns the cover and refuses the other applicants together", async () => {
    db.mcCoverBidDetail.findUnique.mockResolvedValue(PENDING);

    const result = await reviewCoverRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(true);
    expect(db.mCCover.update.mock.calls[0][0].data.coverTutorId).toBe("tutor-1");
    const others = db.approvalRequest.updateMany.mock.calls[0][0];
    expect(others.where).toMatchObject({
      status: "PENDING",
      id: { not: "req-1" },
      mcCoverBidDetails: { some: { coverId: "cover-1" } },
    });
    expect(others.data.status).toBe("REJECTED");
  });

  it("will not assign a class somebody is already covering", async () => {
    db.mcCoverBidDetail.findUnique.mockResolvedValue({
      ...PENDING,
      cover: { coverTutorId: "already-there" },
    });

    const result = await reviewCoverRequest(
      null,
      form({ id: "req-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("declining leaves the slot open for somebody else", async () => {
    db.mcCoverBidDetail.findUnique.mockResolvedValue(PENDING);
    db.approvalRequest.update.mockResolvedValue({});

    const result = await reviewCoverRequest(
      null,
      form({ id: "req-1", decision: "REJECTED", reviewNote: "Need you elsewhere." }),
    );

    expect(result.ok).toBe(true);
    expect(db.approvalRequest.update.mock.calls[0][0].data.status).toBe("REJECTED");
    expect(db.mCCover.update).not.toHaveBeenCalled();
  });

  it("refuses to decide the same offer twice", async () => {
    db.mcCoverBidDetail.findUnique.mockResolvedValue({
      ...PENDING,
      approvalRequest: { status: "APPROVED" },
    });

    const result = await reviewCoverRequest(
      null,
      form({ id: "req-1", decision: "REJECTED" }),
    );

    expect(result.ok).toBe(false);
  });
});

describe("getOpenCoverForTutor", () => {
  const SESSION = {
    date: new Date("2026-08-10T00:00:00Z"),
    startTime: 16 * 60,
    endTime: 17 * 60 + 30,
    courseOffering: {
      room: { name: "Room B" },
      tutorId: "other-tutor",
      subject: {
        id: "subj-1",
        name: "Chemistry",
        gradeLevel: { label: "Form 5" },
      },
      _count: { enrolments: 9 },
    },
  };

  async function run(overrides: {
    requests?: unknown[];
    offerings?: unknown[];
  }) {
    const { getOpenCoverForTutor } = await import("@/services/queries/cover");

    db.mCCover.findMany.mockResolvedValue([
      {
        id: "cover-1",
        leaveRequest: {
          requesterId: "away-user",
          requester: { name: "Sara Abdullah" },
          leaveRequestDetails: [{ leaveType: { label: "Hospitalisation leave" } }],
        },
        classSession: SESSION,
        mcCoverBidDetailCovers: overrides.requests ?? [],
      },
    ]);
    db.tutorProfile.findUnique.mockResolvedValue({ userId: "me-user" });
    db.courseOffering.findMany.mockResolvedValue(overrides.offerings ?? []);

    return getOpenCoverForTutor("tutor-1");
  }

  it("keeps a slot the tutor has applied for even once it clashes", async () => {
    const [slot] = await run({
      requests: [
        {
          approvalRequestId: "req-1",
          tutorId: "tutor-1",
          tutor: { user: { name: "Mei" } },
          approvalRequest: { status: "PENDING" },
        },
      ],
      offerings: [
        { subjectId: "other", dayOfWeek: 1, startTime: 15 * 60, endTime: 17 * 60 },
      ],
    });

    expect(slot.clashes).toBe(true);
    expect(slot.myRequest).toEqual({ id: "req-1", status: "PENDING" });
  });

  it("counts other applicants without counting the reader", async () => {
    const [slot] = await run({
      requests: [
        {
          approvalRequestId: "r1",
          tutorId: "tutor-1",
          tutor: { user: { name: "Me" } },
          approvalRequest: { status: "PENDING" },
        },
        {
          approvalRequestId: "r2",
          tutorId: "tutor-2",
          tutor: { user: { name: "Raj" } },
          approvalRequest: { status: "PENDING" },
        },
        {
          approvalRequestId: "r3",
          tutorId: "tutor-3",
          tutor: { user: { name: "Wong" } },
          approvalRequest: { status: "REJECTED" },
        },
      ],
    });

    expect(slot.otherApplicants).toBe(1);
  });

  it("never offers a tutor their own absence", async () => {
    db.mCCover.findMany.mockResolvedValue([
      {
        id: "cover-1",
        leaveRequest: {
          requesterId: "me-user",
          requester: { name: "Me" },
          leaveRequestDetails: [{ leaveType: { label: "Annual leave" } }],
        },
        classSession: SESSION,
        mcCoverBidDetailCovers: [],
      },
    ]);
    db.tutorProfile.findUnique.mockResolvedValue({ userId: "me-user" });
    db.courseOffering.findMany.mockResolvedValue([]);

    const { getOpenCoverForTutor } = await import("@/services/queries/cover");
    expect(await getOpenCoverForTutor("tutor-1")).toEqual([]);
  });

  it("does not flag a class that merely touches the same hour", async () => {
    const [slot] = await run({
      offerings: [
        { subjectId: "x", dayOfWeek: 1, startTime: 14 * 60, endTime: 16 * 60 },
      ],
    });

    expect(slot.clashes).toBe(false);
  });
});
