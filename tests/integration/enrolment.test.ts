import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { enrolInCourse } = await import("@/services/actions/enrolment");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const OFFERING = {
  id: "off-1",
  dayOfWeek: 1,
  startTime: 16 * 60,
  endTime: 17 * 60 + 30,
  capacity: 15,
  subject: { name: "Mathematics", gradeLevel: { label: "Form 4" } },
  _count: { enrolments: 3 },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
  db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  vi.mocked(prisma.$queryRaw).mockResolvedValue([{ capacity: 15 }]);
  db.enrolment.count.mockResolvedValue(3);
});

describe("enrolInCourse", () => {
  it("enrols when there is room and no clash", async () => {
    db.courseOffering.findUnique.mockResolvedValue(OFFERING);
    db.enrolment.findFirst.mockResolvedValue(null);
    db.enrolment.create.mockResolvedValue({ id: "e1" });

    const result = await enrolInCourse(null, form({ courseOfferingId: "off-1" }));

    expect(result.ok).toBe(true);
    expect(db.enrolment.create).toHaveBeenCalledOnce();
  });

  it("refuses when the class is at capacity", async () => {
    db.courseOffering.findUnique.mockResolvedValue({
      ...OFFERING,
      capacity: 15,
      _count: { enrolments: 15 },
    });
    db.enrolment.findFirst.mockResolvedValue(null);

    const result = await enrolInCourse(null, form({ courseOfferingId: "off-1" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("full");
    expect(db.enrolment.create).not.toHaveBeenCalled();
  });

  it("refuses when another request took the last place after the first check", async () => {
    db.courseOffering.findUnique.mockResolvedValue(OFFERING);
    db.enrolment.findFirst.mockResolvedValue(null);
    db.enrolment.count.mockResolvedValue(15);

    const result = await enrolInCourse(null, form({ courseOfferingId: "off-1" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("full");
    expect(vi.mocked(prisma.$queryRaw).mock.invocationCallOrder[0]).toBeLessThan(
      db.enrolment.count.mock.invocationCallOrder[0],
    );
    expect(db.enrolment.create).not.toHaveBeenCalled();
  });

  it("refuses a class that clashes with one the student already takes", async () => {
    db.courseOffering.findUnique.mockResolvedValue(OFFERING);
    db.enrolment.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "existing",
        courseOffering: { subject: { name: "Physics" } },
      });

    const result = await enrolInCourse(null, form({ courseOfferingId: "off-1" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Physics");

    const where = db.enrolment.findFirst.mock.calls[1][0].where;
    expect(where.courseOffering.dayOfWeek).toBe(1);
    expect(where.courseOffering.startTime).toEqual({ lt: OFFERING.endTime });
    expect(where.courseOffering.endTime).toEqual({ gt: OFFERING.startTime });
  });

  it("does not double-enrol an already active student", async () => {
    db.courseOffering.findUnique.mockResolvedValue(OFFERING);
    db.enrolment.findFirst.mockResolvedValue({ id: "e1", status: "ACTIVE" });

    const result = await enrolInCourse(null, form({ courseOfferingId: "off-1" }));

    expect(result.ok).toBe(false);
    expect(db.enrolment.create).not.toHaveBeenCalled();
  });

  it("reactivates a dropped enrolment instead of creating a duplicate", async () => {
    db.courseOffering.findUnique.mockResolvedValue(OFFERING);
    db.enrolment.findFirst
      .mockResolvedValueOnce({ id: "e1", status: "DROPPED" })
      .mockResolvedValueOnce(null);
    db.enrolment.update.mockResolvedValue({ id: "e1" });

    const result = await enrolInCourse(null, form({ courseOfferingId: "off-1" }));

    expect(result.ok).toBe(true);
    expect(db.enrolment.update).toHaveBeenCalledOnce();
    expect(db.enrolment.create).not.toHaveBeenCalled();
  });

  it("makes a parent say which child they are enrolling", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("PARENT") } as never);

    const result = await enrolInCourse(null, form({ courseOfferingId: "off-1" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("child");
  });

  it("blocks a parent enrolling a child that is not theirs", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("PARENT") } as never);
    db.parentStudentLink.findFirst.mockResolvedValue(null);

    const result = await enrolInCourse(
      null,
      form({ courseOfferingId: "off-1", studentId: "someone-elses-child" }),
    );

    expect(result.ok).toBe(false);
    expect(db.enrolment.create).not.toHaveBeenCalled();
  });
});
