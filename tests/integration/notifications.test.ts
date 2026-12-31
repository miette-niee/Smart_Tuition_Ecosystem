import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { getNotifications } = await import("@/services/queries/common");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
  db.user.count.mockResolvedValue(0);
  db.leaveRequestDetail.findMany.mockResolvedValue([]);
  db.invoice.count.mockResolvedValue(0);
  db.invoice.findMany.mockResolvedValue([]);
  db.announcement.findMany.mockResolvedValue([]);
  db.pin.findMany.mockResolvedValue([]);
  db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  db.enrolment.findMany.mockResolvedValue([]);
  db.homework.findMany.mockResolvedValue([]);
  db.classSession.findMany.mockResolvedValue([]);
  db.attendance.findMany.mockResolvedValue([]);
  db.payslip.findMany.mockResolvedValue([]);
  db.auditLog.findMany.mockResolvedValue([]);
  db.homeworkSubmission.findMany.mockResolvedValue([]);
  db.homeworkUnsubmitLog.findMany.mockResolvedValue([]);
  db.pickupDropLog.findMany.mockResolvedValue([]);
  db.replacementClassDetail.findMany.mockResolvedValue([]);
  db.sessionReplacementDetail.findMany.mockResolvedValue([]);
  db.classChangeDetail.findMany.mockResolvedValue([]);
  db.driverProfile.findUnique.mockResolvedValue(null);
  db.user.aggregate.mockResolvedValue({ _count: 0, _max: { createdAt: null } });
  db.invoice.aggregate.mockResolvedValue({ _count: 0, _max: { dueDate: null } });
  db.approvalRequest.aggregate.mockResolvedValue({
    _count: 0,
    _count_all: 0,
    _max: { createdAt: null },
  });
  db.quizSubmission.aggregate.mockResolvedValue({ _count: 0, _max: { submittedAt: null } });
  db.classSession.aggregate.mockResolvedValue({ _count: 0, _max: { date: null } });
  db.mCCover.aggregate.mockResolvedValue({ _count: { _all: 0 }, _max: { createdAt: null } });
});

describe("getNotifications — ADMIN", () => {
  it("flags invoices the auto-bill cron raised in the last few days", async () => {
    db.invoice.findMany.mockResolvedValue([
      { period: { code: "2026-08" }, issuedOn: new Date("2026-08-28T00:00:00Z") },
      { period: { code: "2026-08" }, issuedOn: new Date("2026-08-28T00:00:00Z") },
    ]);

    const notifications = await getNotifications(sessionUser("ADMIN"));

    const entry = notifications.find((n) => n.id === "auto-billed");
    expect(entry).toBeDefined();
    expect(entry!.title).toContain("2 invoices billed automatically");
    expect(entry!.detail).toContain("August 2026");

    const where = db.invoice.findMany.mock.calls[0][0].where;
    expect(where.autoBilled).toBe(true);
    expect(where.issuedOn.gte).toBeInstanceOf(Date);
  });

  it("says nothing when nothing was auto-billed recently", async () => {
    const notifications = await getNotifications(sessionUser("ADMIN"));

    expect(notifications.find((n) => n.id === "auto-billed")).toBeUndefined();
  });

  it("groups multiple periods into one notification without duplicates", async () => {
    db.invoice.findMany.mockResolvedValue([
      { period: { code: "2026-07" } },
      { period: { code: "2026-08" }, issuedOn: new Date("2026-08-28T00:00:00Z") },
      { period: { code: "2026-08" }, issuedOn: new Date("2026-08-28T00:00:00Z") },
    ]);

    const notifications = await getNotifications(sessionUser("ADMIN"));

    const entry = notifications.find((n) => n.id === "auto-billed");
    expect(entry!.title).toContain("3 invoices");
    expect(entry!.detail).toContain("July 2026");
    expect(entry!.detail).toContain("August 2026");
  });
});

describe("getNotifications — STUDENT — payment reminder", () => {
  it("surfaces a reminder notice when the invoice was recently chased", async () => {
    db.invoice.findMany.mockResolvedValue([
      {
        id: "inv-1",
        status: "UNPAID", issuedOn: new Date("2026-08-01T00:00:00Z"),
        total: 250,
        dueDate: new Date(),
        period: { code: "2026-08" },
        lastRemindedAt: new Date(),
      },
    ]);

    const notifications = await getNotifications(sessionUser("STUDENT"));

    const entry = notifications.find((n) => n.id === "reminder-inv-1");
    expect(entry).toBeDefined();
    expect(entry!.title).toContain("still unpaid");
  });

  it("says nothing extra when the invoice has never been reminded", async () => {
    db.invoice.findMany.mockResolvedValue([
      { id: "inv-1", status: "UNPAID", issuedOn: new Date("2026-08-01T00:00:00Z"), total: 250, dueDate: new Date(), period: { code: "2026-08" }, lastRemindedAt: null },
    ]);

    const notifications = await getNotifications(sessionUser("STUDENT"));

    expect(notifications.find((n) => n.id === "reminder-inv-1")).toBeUndefined();
  });

  it("stops surfacing the reminder notice once it falls outside the 3-day window", async () => {
    const fourDaysAgo = new Date();
    fourDaysAgo.setUTCDate(fourDaysAgo.getUTCDate() - 4);
    db.invoice.findMany.mockResolvedValue([
      { id: "inv-1", status: "UNPAID", issuedOn: new Date("2026-08-01T00:00:00Z"), total: 250, dueDate: new Date(), period: { code: "2026-08" }, lastRemindedAt: fourDaysAgo },
    ]);

    const notifications = await getNotifications(sessionUser("STUDENT"));

    expect(notifications.find((n) => n.id === "reminder-inv-1")).toBeUndefined();
  });
});

describe("getNotifications — PARENT — payment reminder", () => {
  it("surfaces a reminder notice, naming the child, when a linked student's invoice was recently chased", async () => {
    db.invoice.findMany.mockResolvedValue([
      {
        id: "inv-2",
        status: "OVERDUE", issuedOn: new Date("2026-08-01T00:00:00Z"),
        total: 300,
        dueDate: new Date(),
        period: { code: "2026-08" },
        lastRemindedAt: new Date(),
        student: { user: { name: "Alia Ismail" } },
      },
    ]);

    const notifications = await getNotifications(sessionUser("PARENT"));

    const entry = notifications.find((n) => n.id === "reminder-inv-2");
    expect(entry).toBeDefined();
    expect(entry!.title).toContain("Alia Ismail");
  });
});
