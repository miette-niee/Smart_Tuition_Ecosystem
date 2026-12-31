import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { saveCourseOffering, deleteCourseOffering, unarchiveCourseOffering } =
  await import("@/services/actions/timetable");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const VALID = {
  subjectId: "sub-1",
  dayOfWeek: "1",
  startTime: "16:00",
  endTime: "17:30",
  capacity: "15",
  room: "Room A",
  feePerTerm: "220",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({
    user: { ...sessionUser("TUTOR"), id: "00000000-0000-7000-8000-000000000001" },
  } as never);
  db.tutorProfile.findUnique.mockResolvedValue({ id: "tutor-1", userId: "u1" });
  db.tutorSubject.findUnique.mockResolvedValue({ id: "ts-1" });
});

describe("saveCourseOffering — 6.2.3 double-booking", () => {
  it("blocks a slot that overlaps another class for the same tutor", async () => {
    db.courseOffering.findFirst.mockResolvedValue({
      id: "other",
      subject: { name: "Physics", gradeLevel: { label: "Form 4" } },
    });

    const result = await saveCourseOffering(null, form(VALID));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Physics");
    expect(db.courseOffering.create).not.toHaveBeenCalled();
  });

  it("asks Postgres for a genuine overlap, not just an identical start time", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);
    db.courseOffering.create.mockResolvedValue({ id: "new" });

    await saveCourseOffering(null, form(VALID));

    const where = db.courseOffering.findFirst.mock.calls[0][0].where;
    expect(where.startTime).toEqual({ lt: 17 * 60 + 30 });
    expect(where.endTime).toEqual({ gt: 16 * 60 });
    expect(where.dayOfWeek).toBe(1);
  });

  it("creates the class when the slot is free", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);
    db.room.findFirst.mockResolvedValue({ id: "room-a" });
    db.courseOffering.create.mockResolvedValue({ id: "new" });

    const result = await saveCourseOffering(null, form(VALID));

    expect(result.ok).toBe(true);
    expect(db.courseOffering.create).toHaveBeenCalledOnce();
    const data = db.courseOffering.create.mock.calls[0][0].data;
    expect(data.startTime).toBe(960);
    expect(data.endTime).toBe(1050);
    expect(data.tutorId).toBe("tutor-1");
    expect(data.roomId).toBe("room-a");
  });

  it("refuses a subject the tutor is not approved to teach", async () => {
    db.tutorSubject.findUnique.mockResolvedValue(null);

    const result = await saveCourseOffering(null, form(VALID));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("not approved");
    expect(db.courseOffering.create).not.toHaveBeenCalled();
  });

  it("rejects an end time that is not after the start", async () => {
    const result = await saveCourseOffering(
      null,
      form({ ...VALID, startTime: "18:00", endTime: "17:00" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.endTime).toBeTruthy();
    expect(db.courseOffering.findFirst).not.toHaveBeenCalled();
  });

  it("excludes the row being edited from its own conflict check", async () => {
    db.courseOffering.findFirst
      .mockResolvedValueOnce({ id: "existing" })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    db.courseOffering.findUnique.mockResolvedValue({
      tutorId: "tutor-1",
      allowSelfCheckIn: false,
      subjectId: "sub-1",
    });
    db.room.findFirst.mockResolvedValue({ id: "room-a" });
    db.courseOffering.update.mockResolvedValue({ id: "existing" });

    const result = await saveCourseOffering(null, form({ ...VALID, id: "existing" }));

    expect(result.ok).toBe(true);
    expect(db.courseOffering.findFirst).toHaveBeenCalledTimes(3);

    const ownership = db.courseOffering.findFirst.mock.calls[0][0].where;
    expect(ownership.id).toBe("existing");

    const conflict = db.courseOffering.findFirst.mock.calls[1][0].where;
    expect(conflict.id).toEqual({ not: "existing" });

    const roomClash = db.courseOffering.findFirst.mock.calls[2][0].where;
    expect(roomClash.roomId).toBe("room-a");
    expect(roomClash.id).toEqual({ not: "existing" });

    expect(db.courseOffering.update).toHaveBeenCalledOnce();
    expect(db.courseOffering.create).not.toHaveBeenCalled();
  });

  it("refuses to edit a class belonging to another tutor", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);

    const result = await saveCourseOffering(
      null,
      form({ ...VALID, id: "someone-elses-class" }),
    );

    expect(result.ok).toBe(false);
    expect(db.courseOffering.update).not.toHaveBeenCalled();
  });
});

describe("deleteCourseOffering", () => {
  it("refuses while students are still enrolled", async () => {
    db.courseOffering.findFirst.mockResolvedValue({ id: "off-1" });
    db.enrolment.count.mockResolvedValue(4);

    const result = await deleteCourseOffering(null, form({ id: "off-1" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("4 students");
    expect(db.courseOffering.delete).not.toHaveBeenCalled();
  });

  it("deletes once the roster is empty", async () => {
    db.courseOffering.findFirst.mockResolvedValue({ id: "off-1" });
    db.enrolment.count.mockResolvedValue(0);
    db.courseOffering.delete.mockResolvedValue({ id: "off-1" });

    const result = await deleteCourseOffering(null, form({ id: "off-1" }));

    expect(result.ok).toBe(true);
    expect(db.courseOffering.delete).toHaveBeenCalledOnce();
  });
});

describe("archived classes and the tutor's timetable", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
  });

  it("only counts live classes when looking for a clash", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);
    db.courseOffering.findUnique.mockResolvedValue({
      tutorId: "tutor-1",
      dayOfWeek: 1,
      startTime: 960,
      endTime: 1050,
    });
    db.courseOffering.update.mockResolvedValue({});

    await unarchiveCourseOffering(null, form({ id: "off-1" }));

    const clashQuery = db.courseOffering.findFirst.mock.calls.find(
      (call) => call[0]?.where?.tutorId,
    );
    expect(clashQuery?.[0].where).toMatchObject({
      archivedAt: null,
      deletedAt: null,
    });
  });

  it("refuses to restore a class into a slot that is now taken", async () => {
    db.courseOffering.findUnique.mockResolvedValue({
      tutorId: "tutor-1",
      dayOfWeek: 1,
      startTime: 960,
      endTime: 1050,
    });
    db.courseOffering.findFirst.mockResolvedValue({
      id: "off-2",
      subject: { name: "Physics", gradeLevel: { label: "Form 5" } },
    });

    const result = await unarchiveCourseOffering(null, form({ id: "off-1" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Physics");
    expect(db.courseOffering.update).not.toHaveBeenCalled();
  });
});
