import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));
vi.mock("@/services/messaging/classGroups", () => ({
  syncClassGroupMembership: vi.fn().mockResolvedValue({ joined: [], left: [] }),
}));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { syncClassGroupMembership } = await import("@/services/messaging/classGroups");
const { addStudentToClass, inviteStudentsToClass } = await import(
  "@/services/actions/classParticipants"
);

const db = asMock(prisma);

const OFFERING = {
  capacity: 3,
  dayOfWeek: 1,
  startTime: 600,
  endTime: 720,
  _count: { enrolments: 0 },
};

function form(studentIds: string[]) {
  const data = new FormData();
  data.append("courseOfferingId", "off-1");
  for (const id of studentIds) data.append("studentId", id);
  return data;
}

function offering(overrides: Partial<typeof OFFERING> = {}) {
  const { capacity, _count } = { ...OFFERING, ...overrides };
  db.courseOffering.findUnique.mockResolvedValue(OFFERING);
  vi.mocked(prisma.$queryRaw).mockResolvedValue([{ capacity }]);
  db.enrolment.count.mockResolvedValue(_count.enrolments);
}

function enrolments(rows: { id: string; studentId: string; status: string }[]) {
  db.enrolment.findMany.mockResolvedValueOnce(rows);
}

function clashes(studentIds: string[]) {
  db.enrolment.findMany.mockResolvedValueOnce(studentIds.map((studentId) => ({ studentId })));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
  db.courseOffering.findFirst.mockResolvedValue({ id: "off-1" });
});

describe("addStudentToClass", () => {
  it("writes every student in one batch rather than one query each", async () => {
    offering();
    enrolments([]);
    clashes([]);

    const result = await addStudentToClass(null, form(["s1", "s2", "s3"]));

    expect(result).toEqual({ ok: true, message: "Added 3 students." });
    expect(db.enrolment.create).not.toHaveBeenCalled();
    expect(db.enrolment.createMany).toHaveBeenCalledOnce();
    expect(db.enrolment.createMany.mock.calls[0][0].data).toEqual([
      { studentId: "s1", courseOfferingId: "off-1", status: "ACTIVE" },
      { studentId: "s2", courseOfferingId: "off-1", status: "ACTIVE" },
      { studentId: "s3", courseOfferingId: "off-1", status: "ACTIVE" },
    ]);
    expect(db.$transaction).toHaveBeenCalledOnce();
  });

  it("reuses an existing enrolment row instead of creating a second one", async () => {
    offering();
    enrolments([{ id: "e1", studentId: "s1", status: "DROPPED" }]);
    clashes([]);

    await addStudentToClass(null, form(["s1", "s2"]));

    expect(db.enrolment.updateMany.mock.calls[0][0].where).toEqual({ id: { in: ["e1"] } });
    expect(db.enrolment.createMany.mock.calls[0][0].data).toEqual([
      { studentId: "s2", courseOfferingId: "off-1", status: "ACTIVE" },
    ]);
  });

  it("stops at capacity and skips the rest", async () => {
    offering({ capacity: 2, _count: { enrolments: 1 } });
    enrolments([]);
    clashes([]);

    const result = await addStudentToClass(null, form(["s1", "s2", "s3"]));

    expect(result).toEqual({ ok: true, message: "Added 1 student." });
    expect(db.enrolment.createMany.mock.calls[0][0].data).toEqual([
      { studentId: "s1", courseOfferingId: "off-1", status: "ACTIVE" },
    ]);
  });

  it("skips a student already booked elsewhere at that time", async () => {
    offering();
    enrolments([]);
    clashes(["s2"]);

    const result = await addStudentToClass(null, form(["s1", "s2"]));

    expect(result).toEqual({ ok: true, message: "Added 1 student." });
    expect(db.enrolment.createMany.mock.calls[0][0].data).toEqual([
      { studentId: "s1", courseOfferingId: "off-1", status: "ACTIVE" },
    ]);
  });

  it("puts the new members into the class group chat", async () => {
    offering();
    enrolments([]);
    clashes([]);

    await addStudentToClass(null, form(["s1"]));

    expect(syncClassGroupMembership).toHaveBeenCalledWith("off-1");
  });

  it("fails when nobody is left after the checks", async () => {
    offering();
    enrolments([]);
    clashes(["s1"]);

    const result = await addStudentToClass(null, form(["s1"]));

    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.error).toContain("Nobody could be added");
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("inviteStudentsToClass", () => {
  it("invites without consuming a seat or touching the group chat", async () => {
    offering({ capacity: 2, _count: { enrolments: 1 } });
    enrolments([]);
    clashes([]);

    const result = await inviteStudentsToClass(null, form(["s1", "s2", "s3"]));

    expect(result).toEqual({ ok: true, message: "Invited 3 students." });
    expect(db.enrolment.createMany.mock.calls[0][0].data).toHaveLength(3);
    expect(syncClassGroupMembership).not.toHaveBeenCalled();
  });

  it("does not turn an active student back into an invitee", async () => {
    offering();
    enrolments([{ id: "e1", studentId: "s1", status: "ACTIVE" }]);
    clashes([]);

    const result = await inviteStudentsToClass(null, form(["s1", "s2"]));

    expect(result).toEqual({ ok: true, message: "Invited 1 student." });
    expect(db.enrolment.updateMany.mock.calls[0][0].where).toEqual({ id: { in: [] } });
  });

  it("does not invite into a class that is already full", async () => {
    offering({ capacity: 2, _count: { enrolments: 2 } });
    enrolments([]);
    clashes([]);

    const result = await inviteStudentsToClass(null, form(["s1"]));

    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.error).toContain("Nobody could be invited");
  });
});
