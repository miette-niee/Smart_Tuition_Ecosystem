import { ApprovalKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { addDays, startOfToday, toDateKey } from "@/lib/dateTime";
import { getRolloverStatus } from "@/services/rollover";
import { overdueCronJobs } from "../cronHeartbeat";
import {
  cronMissed,
  dropTomorrow,
  errorsSpiked,
  forgotToClockOut,
  maintenanceBannerStuck,
  requestWaitingTooLong,
  rolloverOverdue,
  staffNotClockedIn,
} from "../alerts";

const AGEING_DAYS = 3;
const ERROR_SPIKE_THRESHOLD = 25;
const BANNER_STUCK_HOURS = 24;

const AGEING_QUEUES: { kind: ApprovalKind; label: string }[] = [
  { kind: ApprovalKind.LEAVE, label: "MC application" },
  { kind: ApprovalKind.SUBJECT_TEACHING, label: "teaching request" },
  { kind: ApprovalKind.CLASS_CHANGE, label: "class change" },
  { kind: ApprovalKind.REPLACEMENT_CLASS, label: "replacement class" },
  { kind: ApprovalKind.SESSION_REPLACEMENT, label: "reschedule request" },
  { kind: ApprovalKind.ROUTE_CHANGE, label: "route change" },
  { kind: ApprovalKind.EXPENSE_CLAIM, label: "expense claim" },
];

function dayKey(): string {
  return toDateKey(startOfToday());
}

export async function sweepAgeingRequests(): Promise<number> {
  const cutoff = addDays(startOfToday(), -AGEING_DAYS);
  const day = dayKey();

  let sent = 0;
  for (const queue of AGEING_QUEUES) {
    const count = await prisma.approvalRequest.count({
      where: { requestKind: queue.kind, status: "PENDING", createdAt: { lt: cutoff } },
    });
    if (count === 0) continue;
    await requestWaitingTooLong({ kindLabel: queue.label, count, day });
    sent += 1;
  }
  return sent;
}

export async function sweepDropsTakingEffect(): Promise<number> {
  const tomorrow = addDays(startOfToday(), 1);

  const due = await prisma.enrolment.findMany({
    where: { status: "ACTIVE", pendingDropAt: { gte: tomorrow, lt: addDays(tomorrow, 1) } },
    select: {
      id: true,
      studentId: true,
      courseOffering: { select: { subject: { select: { name: true } } } },
    },
  });

  for (const enrolment of due) {
    await dropTomorrow(enrolment.studentId, {
      subject: enrolment.courseOffering.subject.name,
      enrolmentId: enrolment.id,
    });
  }
  return due.length;
}

export async function sweepStaffClocking(): Promise<number> {
  const today = startOfToday();
  const yesterday = addDays(today, -1);
  const day = dayKey();

  const openShifts = await prisma.staffAttendance.findMany({
    where: { date: yesterday, clockInAt: { not: null }, clockOutAt: null },
    select: { userId: true },
  });
  for (const shift of openShifts) {
    await forgotToClockOut(shift.userId, { day: toDateKey(yesterday) });
  }

  const staff = await prisma.user.findMany({
    where: { status: "ACTIVE", role: { in: [Role.TUTOR, Role.DRIVER, Role.ADMIN] } },
    select: { id: true, name: true },
  });
  const clockedIn = await prisma.staffAttendance.findMany({
    where: { date: today, clockInAt: { not: null } },
    select: { userId: true },
  });
  const clockedInIds = new Set(clockedIn.map((row) => row.userId));
  const missing = staff.filter((member) => !clockedInIds.has(member.id));

  if (missing.length > 0) {
    await staffNotClockedIn({ names: missing.map((member) => member.name), day });
  }

  return openShifts.length + (missing.length > 0 ? 1 : 0);
}

export async function sweepSystemHealth(): Promise<number> {
  let sent = 0;
  const day = dayKey();

  for (const job of await overdueCronJobs()) {
    await cronMissed({ job, day });
    sent += 1;
  }
  const hourAgo = new Date(Date.now() - 3_600_000);

  const errorCount = await prisma.errorLog.count({ where: { createdAt: { gte: hourAgo } } });
  if (errorCount >= ERROR_SPIKE_THRESHOLD) {
    await errorsSpiked({ count: errorCount, hour: new Date().toISOString().slice(0, 13) });
    sent += 1;
  }

  const rollover = await getRolloverStatus();
  if (rollover.due) {
    await rolloverOverdue({ year: rollover.year });
    sent += 1;
  }

  const banner = await prisma.systemSetting.findUnique({
    where: { key: "maintenance_banner_active" },
    select: { value: true, updatedAt: true },
  });
  if (
    banner?.value === "true" &&
    Date.now() - banner.updatedAt.getTime() > BANNER_STUCK_HOURS * 3_600_000
  ) {
    await maintenanceBannerStuck({ day });
    sent += 1;
  }

  return sent;
}
