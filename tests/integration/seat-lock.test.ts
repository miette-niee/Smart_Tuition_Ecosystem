import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));
vi.mock("@/services/messaging/classGroups", () => ({ syncClassGroupMembership: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { syncClassGroupMembership } = await import("@/services/messaging/classGroups");
const { acceptClassInvite } = await import("@/services/actions/classParticipants");
const { reviewClassChange } = await import("@/services/actions/classChange");
const { adminSetEnrolment } = await import("@/services/actions/admin");

const db = asMock(prisma);

const OFFERING = {
  id: "to",
  capacity: 10,
  dayOfWeek: 1,
  startTime: 600,
  endTime: 660,
  subject: { name: "Physics" },
  _count: { enrolments: 9 },
};

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  asMock(prisma).enrolment.findFirst.mockReset();
  vi.mocked(prisma.$queryRaw).mockResolvedValue([{ capacity: 10 }]);
  db.enrolment.count.mockResolvedValue(10);
});

describe("a class that fills up between the check and the write", () => {
  it("refuses an invitation being accepted", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "s1" });
    db.courseOffering.findUnique.mockResolvedValue(OFFERING);
    db.enrolment.findFirst
      .mockResolvedValueOnce({ id: "e1", status: "INVITED", courseOffering: OFFERING })
      .mockResolvedValue(null);

    const result = await acceptClassInvite(null, form({ courseOfferingId: "to" }));

    expect(result).toMatchObject({ ok: false, error: "Physics is full (10 places)." });
    expect(db.enrolment.update).not.toHaveBeenCalled();
  });

  it("leaves the student in their old class when a change is approved too late", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.classChangeDetail.findUnique.mockResolvedValue({
      studentId: "s1",
      fromCourseOfferingId: "from",
      toCourseOfferingId: "to",
      approvalRequest: { status: "PENDING" },
      toCourseOffering: OFFERING,
    });
    db.enrolment.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "e1" })
      .mockResolvedValueOnce(null);

    const result = await reviewClassChange(null, form({ id: "r1", decision: "APPROVED" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("now full");
    expect(db.enrolment.update).not.toHaveBeenCalled();
    expect(db.approvalRequest.update).not.toHaveBeenCalled();
  });
});

describe("adminSetEnrolment", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
  });

  it("still lets an admin go over capacity", async () => {
    db.enrolment.findFirst.mockResolvedValue(null);

    const result = await adminSetEnrolment(null, form({ studentId: "s1", courseOfferingId: "to" }));

    expect(result.ok).toBe(true);
    expect(db.enrolment.create).toHaveBeenCalledOnce();
  });

  it("takes a dropped student out of the class group chat", async () => {
    await adminSetEnrolment(null, form({ studentId: "s1", courseOfferingId: "to", action: "DROP" }));

    expect(syncClassGroupMembership).toHaveBeenCalledWith("to");
  });
});
