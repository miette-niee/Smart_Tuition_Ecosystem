import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/settings", () => ({
  getCenterLocation: vi.fn(),
  distanceMeters: vi.fn(),
}));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { markAttendance, checkInAttendance, tutorCheckIn } =
  await import("@/services/actions/attendance");
const settings = await import("@/lib/settings");

const db = asMock(prisma);

const SESSION = {
  id: "sess-1",
  courseOfferingId: "off-1",
  status: "SCHEDULED",
  courseOffering: {
    enrolments: [
      { studentId: "student-1" },
      { studentId: "student-2" },
    ],
  },
};

function roster(fields: Record<string, string>) {
  const data = new FormData();
  data.append("classSessionId", "sess-1");
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
  db.classSession.findUnique.mockResolvedValue(SESSION);
  db.courseOffering.findFirst.mockResolvedValue({ id: "off-1" });
  db.attendance.findMany.mockResolvedValue([]);
  db.attendance.upsert.mockResolvedValue({});
  db.classSession.update.mockResolvedValue({});
  db.sessionReplacementDetail.findMany.mockResolvedValue([]);
  db.sessionReplacementDetail.findFirst.mockResolvedValue(null);
});

describe("markAttendance", () => {
  it("writes one row per student on the roster", async () => {
    const result = await markAttendance(
      null,
      roster({ "status-student-1": "PRESENT", "status-student-2": "ABSENT" }),
    );

    expect(result.ok).toBe(true);
    expect(db.attendance.upsert).toHaveBeenCalledTimes(2);
  });

  it("ignores a student who is not enrolled — a forged field cannot inject rows", async () => {
    await markAttendance(
      null,
      roster({
        "status-student-1": "PRESENT",
        "status-not-enrolled": "PRESENT",
      }),
    );

    expect(db.attendance.upsert).toHaveBeenCalledOnce();
    const call = db.attendance.upsert.mock.calls[0][0];
    expect(call.where.classSessionId_studentId.studentId).toBe("student-1");
  });

  it("ignores an unknown status value", async () => {
    const result = await markAttendance(
      null,
      roster({ "status-student-1": "TELEPORTED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.attendance.upsert).not.toHaveBeenCalled();
  });

  it("records participation ticks alongside the status", async () => {
    await markAttendance(
      null,
      roster({
        "status-student-1": "PRESENT",
        "asked-student-1": "on",
        "status-student-2": "PRESENT",
      }),
    );

    const first = db.attendance.upsert.mock.calls[0][0];
    expect(first.create.askedQuestion).toBe(true);
    expect(first.create.answeredQuestion).toBe(false);

    const second = db.attendance.upsert.mock.calls[1][0];
    expect(second.create.askedQuestion).toBe(false);
  });

  it("never overwrites a row the MC rule marked excused (6.2.1)", async () => {
    db.attendance.findMany.mockResolvedValue([{ studentId: "student-1" }]);

    const result = await markAttendance(
      null,
      roster({ "status-student-1": "ABSENT", "status-student-2": "PRESENT" }),
    );

    expect(result.ok).toBe(true);
    expect(db.attendance.upsert).toHaveBeenCalledOnce();
    const call = db.attendance.upsert.mock.calls[0][0];
    expect(call.where.classSessionId_studentId.studentId).toBe("student-2");
    if (result.ok) expect(result.message).toContain("excused");
  });

  it("completes the session once the roster is marked", async () => {
    await markAttendance(null, roster({ "status-student-1": "PRESENT" }));

    expect(db.classSession.update).toHaveBeenCalledOnce();
    expect(db.classSession.update.mock.calls[0][0].data.status).toBe("COMPLETED");
  });

  it("refuses to mark a cancelled session", async () => {
    db.classSession.findUnique.mockResolvedValue({
      ...SESSION,
      status: "CANCELLED",
    });

    const result = await markAttendance(
      null,
      roster({ "status-student-1": "PRESENT" }),
    );

    expect(result.ok).toBe(false);
    expect(db.attendance.upsert).not.toHaveBeenCalled();
  });

  it("refuses when the tutor does not own the class", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);

    const result = await markAttendance(
      null,
      roster({ "status-student-1": "PRESENT" }),
    );

    expect(result.ok).toBe(false);
    expect(db.attendance.upsert).not.toHaveBeenCalled();
  });
});

const CHECK_IN_NOW = new Date("2026-08-06T00:05:00.000Z");
const TODAY_KL = new Date(Date.UTC(2026, 7, 6));
const CENTER = { lat: 3.139, lng: 101.6869, radiusMeters: 150 };

function checkInForm(fields: Record<string, string>) {
  const data = new FormData();
  data.set("classSessionId", "sess-1");
  data.set("lat", "3.14");
  data.set("lng", "101.69");
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("checkInAttendance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(CHECK_IN_NOW);
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.classSession.findUnique.mockResolvedValue({
      id: "sess-1",
      date: TODAY_KL,
      startTime: 480,
      endTime: 570,
      status: "SCHEDULED",
      courseOffering: {
        allowSelfCheckIn: true,
        enrolments: [{ studentId: "student-1" }],
      },
    });
    db.attendance.findUnique.mockResolvedValue(null);
    vi.mocked(settings.getCenterLocation).mockResolvedValue(CENTER);
    vi.mocked(settings.distanceMeters).mockReturnValue(50);
    db.attendance.create.mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refuses a class the student is not enrolled in", async () => {
    db.classSession.findUnique.mockResolvedValue({
      id: "sess-1",
      date: TODAY_KL,
      startTime: 480,
      endTime: 570,
      status: "SCHEDULED",
      courseOffering: { allowSelfCheckIn: true, enrolments: [] },
    });

    const result = await checkInAttendance(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.attendance.create).not.toHaveBeenCalled();
  });

  it("refuses when the class has self check-in turned off", async () => {
    db.classSession.findUnique.mockResolvedValue({
      id: "sess-1",
      date: TODAY_KL,
      startTime: 480,
      endTime: 570,
      status: "SCHEDULED",
      courseOffering: {
        allowSelfCheckIn: false,
        enrolments: [{ studentId: "student-1" }],
      },
    });

    const result = await checkInAttendance(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.attendance.create).not.toHaveBeenCalled();
  });

  it("refuses when already marked for this session", async () => {
    db.attendance.findUnique.mockResolvedValue({ id: "att-1" });

    const result = await checkInAttendance(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.attendance.create).not.toHaveBeenCalled();
  });

  it("refuses outside the check-in time window", async () => {
    vi.setSystemTime(new Date("2026-08-05T23:00:00.000Z"));

    const result = await checkInAttendance(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.attendance.create).not.toHaveBeenCalled();
  });

  it("refuses when the center location has not been configured", async () => {
    vi.mocked(settings.getCenterLocation).mockResolvedValue(null);

    const result = await checkInAttendance(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.attendance.create).not.toHaveBeenCalled();
  });

  it("refuses when too far from the center", async () => {
    vi.mocked(settings.distanceMeters).mockReturnValue(500);

    const result = await checkInAttendance(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.attendance.create).not.toHaveBeenCalled();
  });

  it("marks PRESENT on time, within the geofence", async () => {
    const result = await checkInAttendance(null, checkInForm({}));

    expect(result.ok).toBe(true);
    const data = db.attendance.create.mock.calls[0][0].data;
    expect(data.status).toBe("PRESENT");
    expect(data.studentId).toBe("student-1");
    expect(data.markedById).toBe("00000000-0000-7000-8000-000000000001");
  });

  it("marks LATE once past the grace period", async () => {
    vi.setSystemTime(new Date("2026-08-06T00:20:00.000Z"));

    const result = await checkInAttendance(null, checkInForm({}));

    expect(result.ok).toBe(true);
    expect(db.attendance.create.mock.calls[0][0].data.status).toBe("LATE");
  });
});

describe("tutorCheckIn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(CHECK_IN_NOW);
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.classSession.findUnique.mockResolvedValue({
      id: "sess-1",
      courseOfferingId: "off-1",
      date: TODAY_KL,
      startTime: 480,
      endTime: 570,
      status: "SCHEDULED",
      tutorCheckedInAt: null,
      courseOffering: { allowSelfCheckIn: true },
    });
    db.courseOffering.findFirst.mockResolvedValue({ id: "off-1" });
    vi.mocked(settings.getCenterLocation).mockResolvedValue(CENTER);
    vi.mocked(settings.distanceMeters).mockReturnValue(50);
    db.classSession.update.mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refuses when the tutor does not own the offering", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);

    const result = await tutorCheckIn(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.classSession.update).not.toHaveBeenCalled();
  });

  it("refuses when already checked in", async () => {
    db.classSession.findUnique.mockResolvedValue({
      id: "sess-1",
      courseOfferingId: "off-1",
      date: TODAY_KL,
      startTime: 480,
      endTime: 570,
      status: "SCHEDULED",
      tutorCheckedInAt: new Date(),
      courseOffering: { allowSelfCheckIn: true },
    });

    const result = await tutorCheckIn(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.classSession.update).not.toHaveBeenCalled();
  });

  it("refuses when too far from the center", async () => {
    vi.mocked(settings.distanceMeters).mockReturnValue(500);

    const result = await tutorCheckIn(null, checkInForm({}));

    expect(result.ok).toBe(false);
    expect(db.classSession.update).not.toHaveBeenCalled();
  });

  it("checks in on time, within the geofence", async () => {
    const result = await tutorCheckIn(null, checkInForm({}));

    expect(result.ok).toBe(true);
    expect(db.classSession.update.mock.calls[0][0].data.tutorCheckedInAt).toBeInstanceOf(Date);
  });
});
