import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { getSessionRoster } = await import("@/services/queries/tutor");

const db = asMock(prisma);

const SESSION = {
  id: "session-1",
  date: new Date("2026-08-19T00:00:00.000Z"),
  startTime: 540,
  endTime: 660,
  attendanceCode: null,
  courseOfferingId: "co-1",
  courseOffering: {
    subject: { name: "Mathematics" },
    enrolments: [{ studentId: "student-1", student: { user: { name: "Siti Rahman" } } }],
  },
  attendance: [],
};

function userSelection(args: Record<string, unknown>): unknown {
  const select = args.select as Record<string, Record<string, unknown>>;
  const offering = select.courseOffering.select as Record<string, Record<string, unknown>>;
  const enrolments = offering.enrolments.select as Record<string, Record<string, unknown>>;
  return (enrolments.student.select as Record<string, unknown>).user;
}

beforeEach(() => {
  vi.clearAllMocks();
  db.sessionReplacementDetail.findMany.mockResolvedValue([]);
});

describe("getSessionRoster", () => {
  it("asks the database for a student's name and nothing else about them", async () => {
    db.classSession.findUnique.mockResolvedValue(SESSION);

    await getSessionRoster("session-1");

    const args = db.classSession.findUnique.mock.calls[0][0];
    expect(args.include).toBeUndefined();
    expect(userSelection(args)).toEqual({ select: { name: true } });
  });

  it("does not ask for a student's contact or identity fields", async () => {
    db.classSession.findUnique.mockResolvedValue(SESSION);

    await getSessionRoster("session-1");

    const serialized = JSON.stringify(db.classSession.findUnique.mock.calls[0][0]);
    for (const field of [
      "icNumber",
      "dateOfBirth",
      "addressLine1",
      "postcode",
      "phone",
      "email",
      "passwordHash",
    ]) {
      expect(serialized).not.toContain(field);
    }
  });

  it("returns only the roster fields the attendance UI renders", async () => {
    db.classSession.findUnique.mockResolvedValue(SESSION);

    const loaded = await getSessionRoster("session-1");

    expect(loaded?.roster).toEqual([
      {
        studentId: "student-1",
        name: "Siti Rahman",
        current: null,
        isMakeup: false,
        makeupForDate: null,
      },
    ]);
  });

  it("asks for the replacement student's name only, too", async () => {
    db.classSession.findUnique.mockResolvedValue(SESSION);
    db.sessionReplacementDetail.findMany.mockResolvedValue([]);

    await getSessionRoster("session-1");

    const args = db.sessionReplacementDetail.findMany.mock.calls[0][0];
    expect(args.include).toBeUndefined();
    expect(args.select.student).toEqual({ select: { user: { select: { name: true } } } });
  });
});
