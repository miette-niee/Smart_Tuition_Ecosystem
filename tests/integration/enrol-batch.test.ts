import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { adminEnrolStudents } = await import("@/services/actions/admin");

const db = asMock(prisma);

function form(offeringId: string, studentIds: string[]) {
  const data = new FormData();
  data.append("courseOfferingId", offeringId);
  for (const id of studentIds) data.append("studentIds", id);
  return data;
}

const OFFERING = {
  capacity: 15,
  subject: { name: "Chemistry", gradeLevelId: "form-5" },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
  vi.mocked(prisma.$queryRaw).mockResolvedValue([{ capacity: 15 }]);
  db.enrolment.count.mockResolvedValue(14);
});

describe("adminEnrolStudents", () => {
  it("refuses anyone who is not an admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await adminEnrolStudents(null, form("off-1", ["s1"]));

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("will not enrol a student from another year group", async () => {
    db.courseOffering.findFirst.mockResolvedValue(OFFERING);
    db.studentProfile.findMany.mockResolvedValue([{ id: "s1" }]);

    const result = await adminEnrolStudents(null, form("off-1", ["s1", "s2"]));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("year group");
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("scopes the eligibility check to the class's own year group", async () => {
    db.courseOffering.findFirst.mockResolvedValue(OFFERING);
    db.studentProfile.findMany.mockResolvedValue([{ id: "s1" }]);

    await adminEnrolStudents(null, form("off-1", ["s1"]));

    const where = db.studentProfile.findMany.mock.calls[0][0].where;
    expect(where.gradeLevelId).toBe("form-5");
    expect(where.deletedAt).toBeNull();
  });

  it("adds everyone ticked in one transaction", async () => {
    db.courseOffering.findFirst.mockResolvedValue(OFFERING);
    db.studentProfile.findMany.mockResolvedValue([
      { id: "s1" },
      { id: "s2" },
    ]);
    db.enrolment.findMany.mockResolvedValue([
      { id: "existing-1", studentId: "s1" },
    ]);

    const result = await adminEnrolStudents(null, form("off-1", ["s1", "s2"]));

    expect(result.ok).toBe(true);
    expect(db.enrolment.update).toHaveBeenCalledTimes(1);
    expect(db.enrolment.update.mock.calls[0][0]).toEqual({
      where: { id: "existing-1" },
      data: { status: "ACTIVE" },
    });
    expect(db.enrolment.create).toHaveBeenCalledTimes(1);
    expect(db.enrolment.create.mock.calls[0][0].data).toEqual({
      studentId: "s2",
      courseOfferingId: "off-1",
    });
  });

  it("reports going over capacity rather than refusing", async () => {
    db.courseOffering.findFirst.mockResolvedValue(OFFERING);
    db.studentProfile.findMany.mockResolvedValue([
      { id: "s1" },
      { id: "s2" },
      { id: "s3" },
      { id: "s4" },
    ]);
    db.enrolment.findMany.mockResolvedValue([]);
    db.enrolment.count.mockResolvedValue(16);

    const result = await adminEnrolStudents(
      null,
      form("off-1", ["s1", "s2", "s3", "s4"]),
    );

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.message).toContain("1 over its capacity");
  });

  it("says so when nobody was ticked", async () => {
    const result = await adminEnrolStudents(null, form("off-1", []));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.studentIds).toBeTruthy();
    expect(db.courseOffering.findFirst).not.toHaveBeenCalled();
  });
});
