import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { reviewMCApplication, submitMCApplication } = await import(
  "@/services/actions/mc"
);

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

function signedInAs(role: Parameters<typeof sessionUser>[0]) {
  vi.mocked(auth).mockResolvedValue({ user: sessionUser(role) } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-07-15T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("reviewMCApplication — 6.2.1 auto-excuse", () => {
  const requesterId = "00000000-0000-7000-8000-000000000009";

  const detail = {
    approvalRequestId: "mc-1",
    onBehalfOfStudentId: null,
    leaveTypeId: null,
    leaveType: null,
    dayPart: "FULL",
    dateFrom: new Date("2026-08-03T00:00:00Z"),
    dateTo: new Date("2026-08-04T00:00:00Z"),
    daysDeducted: null,
    approvalRequest: {
      id: "mc-1",
      requesterId,
      requesterRole: "STUDENT",
      status: "PENDING",
    },
  };

  it("a morning MC excuses only the morning classes", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      dayPart: "AM",
      dateTo: detail.dateFrom,
    });
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.classSession.findMany.mockResolvedValue([
      { id: "morning", startTime: 9 * 60 },
      { id: "afternoon", startTime: 15 * 60 },
    ]);
    db.attendance.findMany.mockResolvedValue([]);
    db.attendance.upsert.mockResolvedValue({});

    await reviewMCApplication(null, form({ id: "mc-1", decision: "APPROVED" }));

    expect(db.attendance.upsert).toHaveBeenCalledTimes(1);
    const only = db.attendance.upsert.mock.calls[0][0];
    expect(only.where.classSessionId_studentId.classSessionId).toBe("morning");
  });

  it("marks every overlapping session excused when approved", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue(detail);
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.classSession.findMany.mockResolvedValue([{ id: "s1" }, { id: "s2" }]);
    db.attendance.findMany.mockResolvedValue([]);
    db.attendance.upsert.mockResolvedValue({});

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(true);
    expect(db.attendance.upsert).toHaveBeenCalledTimes(2);

    const first = db.attendance.upsert.mock.calls[0][0];
    expect(first.create.status).toBe("EXCUSED");
    expect(first.update.status).toBe("EXCUSED");
    expect(first.create.markedById).toBeUndefined();
  });

  it("only looks at sessions inside the MC date range that were not cancelled", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue(detail);
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.classSession.findMany.mockResolvedValue([]);

    await reviewMCApplication(null, form({ id: "mc-1", decision: "APPROVED" }));

    const where = db.classSession.findMany.mock.calls[0][0].where;
    expect(where.date).toEqual({ gte: detail.dateFrom, lte: detail.dateTo });
    expect(where.status).toEqual({ not: "CANCELLED" });
    expect(where.courseOffering.enrolments.some).toMatchObject({
      studentId: "student-1",
      status: "ACTIVE",
    });
  });

  it("leaves a session the tutor already marked alone", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue(detail);
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.classSession.findMany.mockResolvedValue([{ id: "s1" }, { id: "s2" }]);
    db.attendance.findMany.mockResolvedValue([{ classSessionId: "s1" }]);
    db.attendance.upsert.mockResolvedValue({});

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(true);
    expect(db.attendance.upsert).toHaveBeenCalledTimes(1);
    expect(db.attendance.upsert.mock.calls[0][0].where.classSessionId_studentId)
      .toEqual({ classSessionId: "s2", studentId: "student-1" });

    expect(db.attendance.findMany.mock.calls[0][0].where.markedById).toEqual({
      not: null,
    });
  });

  it("writes every excused row in one transaction", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue(detail);
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.classSession.findMany.mockResolvedValue([{ id: "s1" }, { id: "s2" }]);
    db.attendance.findMany.mockResolvedValue([]);
    db.attendance.upsert.mockResolvedValue({});

    await reviewMCApplication(null, form({ id: "mc-1", decision: "APPROVED" }));

    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.attendance.upsert).toHaveBeenCalledTimes(2);
  });

  it("touches no attendance when the application is rejected", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue(detail);
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});

    const result = await reviewMCApplication(
      null,
      form({
        id: "mc-1",
        decision: "REJECTED",
        reviewNote: "No supporting document attached.",
      }),
    );

    expect(result.ok).toBe(true);
    expect(db.attendance.upsert).not.toHaveBeenCalled();
  });

  it("refuses a rejection with no reason", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue(detail);

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "REJECTED" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.reviewNote).toBeTruthy();
    expect(db.approvalRequest.update).not.toHaveBeenCalled();
  });

  it("records the working days an approval consumes", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      dateFrom: new Date("2026-08-03T00:00:00Z"),
      dateTo: new Date("2026-08-05T00:00:00Z"),
      dayPart: "FULL",
      leaveTypeId: null,
    });
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.classSession.findMany.mockResolvedValue([]);

    await reviewMCApplication(null, form({ id: "mc-1", decision: "APPROVED" }));

    expect(db.leaveRequestDetail.update.mock.calls[0][0].data.daysDeducted).toBe(3);
  });

  it("deducts approved leave from the staff member's balance", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      approvalRequest: { ...detail.approvalRequest, requesterRole: "TUTOR" },
      dateFrom: new Date("2026-08-03T00:00:00Z"),
      dateTo: new Date("2026-08-03T00:00:00Z"),
      dayPart: "PM",
      leaveTypeId: "leave-annual",
      leaveType: {
        isPaid: true,
        defaultDays: 14,
        label: "Annual leave",
      },
    });
    db.leaveBalance.findUnique.mockResolvedValue({
      id: "bal-1",
      entitled: 14,
      used: 2,
    });
    db.leaveBalance.update.mockResolvedValue({});
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.tutorProfile.findUnique.mockResolvedValue(null);
    db.classSession.findMany.mockResolvedValue([]);

    await reviewMCApplication(null, form({ id: "mc-1", decision: "APPROVED" }));

    expect(db.leaveBalance.update.mock.calls[0][0].data.used.increment).toBe(0.5);
  });

  it("refuses a tutor's leave when classes have no replacement arranged", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      approvalRequest: { ...detail.approvalRequest, requesterRole: "TUTOR" },
      leaveTypeId: null,
      leaveType: null,
    });
    db.tutorProfile.findUnique.mockResolvedValue({ id: "tutor-1" });
    db.classSession.findMany.mockResolvedValue([
      { id: "s1", startTime: 16 * 60 },
      { id: "s2", startTime: 18 * 60 },
    ]);

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.allowUncovered).toBeTruthy();
    expect(db.approvalRequest.update).not.toHaveBeenCalled();
  });

  it("only counts sessions inside a half-day as needing a replacement", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      approvalRequest: { ...detail.approvalRequest, requesterRole: "TUTOR" },
      dayPart: "AM",
      leaveTypeId: null,
      leaveType: null,
    });
    db.tutorProfile.findUnique.mockResolvedValue({ id: "tutor-1" });
    db.classSession.findMany.mockResolvedValue([
      { id: "s1", startTime: 16 * 60 },
      { id: "s2", startTime: 18 * 60 },
    ]);
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.mCCover.createMany.mockResolvedValue({ count: 0 });

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(true);
  });

  it("lets an admin approve uncovered leave deliberately", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      approvalRequest: { ...detail.approvalRequest, requesterRole: "TUTOR" },
      leaveTypeId: null,
      leaveType: null,
    });
    db.tutorProfile.findUnique.mockResolvedValue({ id: "tutor-1" });
    db.classSession.findMany.mockResolvedValue([
      { id: "s1", startTime: 16 * 60 },
    ]);
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.mCCover.createMany.mockResolvedValue({ count: 1 });

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED", allowUncovered: "on" }),
    );

    expect(result.ok).toBe(true);
    expect(db.approvalRequest.update).toHaveBeenCalled();
  });

  it("refuses an approval that would exceed the balance", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      approvalRequest: { ...detail.approvalRequest, requesterRole: "TUTOR" },
      dateFrom: new Date("2026-08-03T00:00:00Z"),
      dateTo: new Date("2026-08-07T00:00:00Z"),
      dayPart: "FULL",
      leaveTypeId: "leave-annual",
      leaveType: { isPaid: true, defaultDays: 14, label: "Annual leave" },
    });
    db.leaveBalance.findUnique.mockResolvedValue({
      id: "bal-1",
      entitled: 14,
      used: 13,
    });

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.approvalRequest.update).not.toHaveBeenCalled();
    expect(db.leaveBalance.update).not.toHaveBeenCalled();
  });

  it("excuses nobody for a tutor's own leave — there are no rows to excuse", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      approvalRequest: { ...detail.approvalRequest, requesterRole: "TUTOR" },
      leaveTypeId: null,
      leaveType: null,
    });
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.studentProfile.findUnique.mockResolvedValue(null);
    db.tutorProfile.findUnique.mockResolvedValue(null);

    await reviewMCApplication(null, form({ id: "mc-1", decision: "APPROVED" }));

    expect(db.attendance.upsert).not.toHaveBeenCalled();
  });

  it("refuses to review the same application twice", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      approvalRequest: { ...detail.approvalRequest, status: "APPROVED" },
    });

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "REJECTED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.approvalRequest.update).not.toHaveBeenCalled();
  });

  it("is admin-only — a tutor cannot approve", async () => {
    signedInAs("TUTOR");

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.approvalRequest.update).not.toHaveBeenCalled();
  });

  it("auto-rejects instead of recording a decision once the date has passed", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      dateFrom: new Date("2026-07-01T00:00:00Z"),
      dateTo: new Date("2026-07-02T00:00:00Z"),
    });
    db.approvalRequest.update.mockResolvedValue({});

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(false);
    expect(db.approvalRequest.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: "mc-1" },
      data: expect.objectContaining({ status: "REJECTED", autoResolved: true }),
    });
    expect(db.attendance.upsert).not.toHaveBeenCalled();
  });

  it("still records a real decision on a stale request an admin has manually reopened", async () => {
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      ...detail,
      dateFrom: new Date("2026-07-01T00:00:00Z"),
      dateTo: new Date("2026-07-02T00:00:00Z"),
      approvalRequest: { ...detail.approvalRequest, reopenedAt: new Date("2026-07-10T00:00:00Z") },
    });
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.classSession.findMany.mockResolvedValue([]);

    const result = await reviewMCApplication(
      null,
      form({ id: "mc-1", decision: "APPROVED" }),
    );

    expect(result.ok).toBe(true);
    expect(db.approvalRequest.update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "APPROVED" }) }),
    );
  });
});

describe("reopenMCApplication", () => {
  it("marks the request as manually reopened", async () => {
    const { reopenMCApplication } = await import("@/services/actions/mc");
    signedInAs("ADMIN");
    db.leaveRequestDetail.findUnique.mockResolvedValue({
      leaveTypeId: null,
      dateFrom: new Date("2026-07-01T00:00:00Z"),
      daysDeducted: null,
      approvalRequest: { id: "mc-1", status: "REJECTED", requesterId: "user-1" },
    });
    db.approvalRequest.update.mockResolvedValue({});
    db.leaveRequestDetail.update.mockResolvedValue({});

    const result = await reopenMCApplication(null, form({ id: "mc-1" }));

    expect(result.ok).toBe(true);
    const { data } = db.approvalRequest.update.mock.calls[0][0];
    expect(data.status).toBe("PENDING");
    expect(data.reopenedAt).toBeInstanceOf(Date);
  });
});

describe("autoRejectStaleRequests", () => {
  it("skips a stale request that was already manually reopened", async () => {
    const { autoRejectStaleRequests } = await import("@/services/actions/mc");
    db.leaveRequestDetail.findMany.mockResolvedValue([]);

    await autoRejectStaleRequests();

    const where = db.leaveRequestDetail.findMany.mock.calls[0][0].where;
    expect(where.approvalRequest.reopenedAt).toBeNull();
  });
});

describe("submitMCApplication", () => {
  it("rejects an end date before the start date", async () => {
    signedInAs("STUDENT");

    const result = await submitMCApplication(
      null,
      form({
        dateFrom: "2026-08-10",
        dateTo: "2026-08-01",
        reason: "Fever, advised rest by the clinic.",
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.dateTo).toBeTruthy();
    expect(db.approvalRequest.create).not.toHaveBeenCalled();
  });

  it("makes a parent name which child the MC is for", async () => {
    signedInAs("PARENT");

    const result = await submitMCApplication(
      null,
      form({
        dateFrom: "2026-08-10",
        dateTo: "2026-08-11",
        reason: "Fever, advised rest by the clinic.",
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("child");
    expect(db.approvalRequest.create).not.toHaveBeenCalled();
  });

  it("makes a tutor say which leave the days come out of", async () => {
    signedInAs("TUTOR");

    const result = await submitMCApplication(
      null,
      form({
        dateFrom: "2026-08-10",
        dateTo: "2026-08-11",
        reason: "Fever, advised rest by the clinic.",
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.leaveTypeId).toBeTruthy();
    expect(db.approvalRequest.create).not.toHaveBeenCalled();
  });

  it("refuses a leave type that is not on the active list", async () => {
    signedInAs("TUTOR");
    db.leaveType.findFirst.mockResolvedValue(null);

    const result = await submitMCApplication(
      null,
      form({
        dateFrom: "2026-08-10",
        dateTo: "2026-08-11",
        reason: "Fever, advised rest by the clinic.",
        leaveTypeId: "not-a-real-type",
      }),
    );

    expect(result.ok).toBe(false);
    expect(db.approvalRequest.create).not.toHaveBeenCalled();
  });

  it("stores the half-day choice a tutor makes", async () => {
    signedInAs("TUTOR");
    db.leaveType.findFirst.mockResolvedValue({ id: "leave-annual" });
    db.approvalRequest.create.mockResolvedValue({ id: "req-1" });
    db.leaveRequestDetail.create.mockResolvedValue({});

    const result = await submitMCApplication(
      null,
      form({
        dateFrom: "2026-08-10",
        dateTo: "2026-08-10",
        reason: "Clinic appointment in the morning.",
        leaveTypeId: "leave-annual",
        dayPart: "AM",
      }),
    );

    expect(result.ok).toBe(true);
    const detail =
      db.approvalRequest.create.mock.calls[0][0].data.leaveRequestDetails.create;
    expect(detail.dayPart).toBe("AM");
    expect(detail.leaveTypeId).toBe("leave-annual");
  });

  it("never charges a student's MC to a leave type", async () => {
    signedInAs("STUDENT");
    db.approvalRequest.create.mockResolvedValue({ id: "req-1" });
    db.leaveRequestDetail.create.mockResolvedValue({});

    const result = await submitMCApplication(
      null,
      form({
        dateFrom: "2026-08-10",
        dateTo: "2026-08-11",
        reason: "Fever, advised rest by the clinic.",
        leaveTypeId: "leave-annual",
        dayPart: "sideways",
      }),
    );

    expect(result.ok).toBe(true);
    const detail =
      db.approvalRequest.create.mock.calls[0][0].data.leaveRequestDetails.create;
    expect(detail.leaveTypeId).toBeNull();
    expect(detail.dayPart).toBe("FULL");
  });
});
