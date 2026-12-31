"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { AttendanceStatus, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertOwnsOffering,
  requireRoleForAction,
  requireStudentProfile,
} from "@/middleware/auth/guards";
import { minutesNowAtCenter, startOfToday } from "@/services/queries/common";
import { distanceMeters, getCenterLocation } from "@/lib/settings";
import { childCheckedIn, childMarkedLate } from "@/services/notifications/alerts";
import { fail, guarded, ok, type ActionResult } from "./result";

const CHECK_IN_LEAD_MINUTES = 15;
const LATE_THRESHOLD_MINUTES = 10;

async function creditMakeupOriginalSession(classSessionId: string, studentId: string) {
  const booking = await prisma.sessionReplacementDetail.findFirst({
    where: {
      substituteSessionId: classSessionId,
      studentId,
      approvalRequest: { status: "APPROVED" },
    },
    select: { originalSessionId: true },
  });
  if (!booking) return;

  await prisma.attendance.upsert({
    where: {
      classSessionId_studentId: {
        classSessionId: booking.originalSessionId,
        studentId,
      },
    },
    create: {
      classSessionId: booking.originalSessionId,
      studentId,
      status: "PRESENT",
      note: "Attended via an approved replacement session.",
    },
    update: {
      status: "PRESENT",
      note: "Attended via an approved replacement session.",
      markedAt: new Date(),
    },
  });
}

async function announceArrival(
  classSessionId: string,
  studentId: string,
  status: AttendanceStatus,
  minutesLate: number | null,
): Promise<void> {
  try {
    if (status !== "PRESENT" && status !== "LATE") return;

    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId },
      select: { user: { select: { name: true } } },
    });
    const session = await prisma.classSession.findUnique({
      where: { id: classSessionId },
      select: { courseOffering: { select: { subject: { select: { name: true } } } } },
    });
    if (!student || !session) return;

    const studentName = student.user.name;
    const subject = session.courseOffering.subject.name;

    if (status === "LATE") {
      await childMarkedLate(studentId, {
        studentName,
        subject,
        minutes: minutesLate,
        sessionId: classSessionId,
      });
      return;
    }
    await childCheckedIn(studentId, { studentName, subject, sessionId: classSessionId });
  } catch (error) {
    console.error("Could not send the announceArrival notification:", error);
  }
}

export async function markAttendance(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);

    const classSessionId = String(formData.get("classSessionId") ?? "");
    const session = await prisma.classSession.findUnique({
      where: { id: classSessionId },
      include: {
        courseOffering: {
          include: { enrolments: { where: { status: "ACTIVE" } } },
        },
      },
    });
    if (!session) return fail("That class session no longer exists.");

    await assertOwnsOffering(user, session.courseOfferingId);

    if (session.status === "CANCELLED") {
      return fail("This session was cancelled — attendance cannot be marked.");
    }

    const makeupBookings = await prisma.sessionReplacementDetail.findMany({
      where: { substituteSessionId: classSessionId, approvalRequest: { status: "APPROVED" } },
      select: { studentId: true },
    });
    const enrolledIds = new Set([
      ...session.courseOffering.enrolments.map((enrolment) => enrolment.studentId),
      ...makeupBookings.map((booking) => booking.studentId),
    ]);

    const entries: {
      studentId: string;
      status: AttendanceStatus;
      askedQuestion: boolean;
      answeredQuestion: boolean;
    }[] = [];
    for (const [key, value] of formData.entries()) {
      if (!key.startsWith("status-")) continue;
      const studentId = key.slice("status-".length);
      if (!enrolledIds.has(studentId)) continue;
      const status = String(value) as AttendanceStatus;
      if (!Object.values(AttendanceStatus).includes(status)) continue;
      entries.push({
        studentId,
        status,
        askedQuestion: formData.get(`asked-${studentId}`) !== null,
        answeredQuestion: formData.get(`answered-${studentId}`) !== null,
      });
    }

    if (entries.length === 0) {
      return fail("Mark at least one student before saving.");
    }

    const excused = await prisma.attendance.findMany({
      where: {
        classSessionId,
        status: "EXCUSED",
        note: "Auto-excused by approved MC.",
      },
      select: { studentId: true },
    });
    const lockedIds = new Set(excused.map((row) => row.studentId));

    const marked = entries.filter((entry) => !lockedIds.has(entry.studentId));
    const markedAt = new Date();

    await prisma.$transaction(async (tx) => {
      for (const entry of marked) {
        await tx.attendance.upsert({
          where: {
            classSessionId_studentId: {
              classSessionId,
              studentId: entry.studentId,
            },
          },
          create: {
            classSessionId,
            studentId: entry.studentId,
            status: entry.status,
            askedQuestion: entry.askedQuestion,
            answeredQuestion: entry.answeredQuestion,
            markedById: user.id,
          },
          update: {
            status: entry.status,
            askedQuestion: entry.askedQuestion,
            answeredQuestion: entry.answeredQuestion,
            markedById: user.id,
            markedAt,
          },
        });
      }

      if (session.status === "SCHEDULED") {
        await tx.classSession.update({
          where: { id: classSessionId },
          data: { status: "COMPLETED" },
        });
      }
    });

    for (const entry of marked) {
      if (entry.status === "PRESENT" || entry.status === "LATE") {
        await creditMakeupOriginalSession(classSessionId, entry.studentId);
      }
      await announceArrival(classSessionId, entry.studentId, entry.status, null);
    }

    revalidatePath("/", "layout");
    const skipped = entries.filter((entry) => lockedIds.has(entry.studentId)).length;
    return ok(
      skipped > 0
        ? `Attendance saved. ${skipped} student${skipped === 1 ? "" : "s"} left as excused by an approved MC.`
        : "Attendance saved.",
    );
  });
}

function parseCoords(formData: FormData): { lat: number; lng: number } | null {
  const lat = Number(formData.get("lat"));
  const lng = Number(formData.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

async function assertCheckInWindow(session: {
  date: Date;
  startTime: number;
  endTime: number;
  status: string;
}, coords: { lat: number; lng: number }): Promise<string | null> {
  if (session.status === "CANCELLED") return "This session was cancelled.";

  const today = startOfToday();
  if (session.date.getTime() !== today.getTime()) {
    return "Check-in only opens on the day of the class.";
  }

  const nowMinutes = minutesNowAtCenter();
  if (nowMinutes < session.startTime - CHECK_IN_LEAD_MINUTES || nowMinutes > session.endTime) {
    return "Check-in is only open shortly before and during the class.";
  }

  const center = await getCenterLocation();
  if (!center) {
    return "Self check-in location has not been set up yet — ask the center to configure it in Settings.";
  }
  const distance = distanceMeters(coords, center);
  if (distance > center.radiusMeters) {
    return `You're too far from the center to check in (about ${Math.round(distance)}m away).`;
  }

  return null;
}

export async function checkInAttendance(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const classSessionId = String(formData.get("classSessionId") ?? "");

    const coords = parseCoords(formData);
    if (!coords) return fail("Could not read your location. Try again.");

    const session = await prisma.classSession.findUnique({
      where: { id: classSessionId },
      include: {
        courseOffering: {
          include: {
            enrolments: { where: { studentId: student.id, status: "ACTIVE" } },
          },
        },
      },
    });
    if (!session || session.courseOffering.enrolments.length === 0) {
      return fail("That class session is not on your timetable.");
    }
    if (!session.courseOffering.allowSelfCheckIn) {
      return fail("Self check-in is not turned on for this class.");
    }

    const existing = await prisma.attendance.findUnique({
      where: { classSessionId_studentId: { classSessionId, studentId: student.id } },
    });
    if (existing) return fail("You're already marked for this session.");

    const windowError = await assertCheckInWindow(session, coords);
    if (windowError) return fail(windowError);

    const nowMinutes = minutesNowAtCenter();
    const minutesLate = Math.max(0, nowMinutes - session.startTime);

    await prisma.attendance.create({
      data: {
        classSessionId,
        studentId: student.id,
        status: minutesLate > LATE_THRESHOLD_MINUTES ? "LATE" : "PRESENT",
        checkInAt: new Date(),
        minutesLate: minutesLate > 0 ? minutesLate : null,
        markedById: user.id,
      },
    });
    await announceArrival(
      classSessionId,
      student.id,
      minutesLate > LATE_THRESHOLD_MINUTES ? "LATE" : "PRESENT",
      minutesLate,
    );

    revalidatePath("/", "layout");
    return ok("Checked in.");
  });
}

export async function tutorCheckIn(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const classSessionId = String(formData.get("classSessionId") ?? "");

    const coords = parseCoords(formData);
    if (!coords) return fail("Could not read your location. Try again.");

    const session = await prisma.classSession.findUnique({
      where: { id: classSessionId },
      include: { courseOffering: true },
    });
    if (!session) return fail("That class session no longer exists.");
    await assertOwnsOffering(user, session.courseOfferingId);

    if (!session.courseOffering.allowSelfCheckIn) {
      return fail("Self check-in is not turned on for this class.");
    }
    if (session.tutorCheckedInAt) return fail("You're already checked in for this session.");

    const windowError = await assertCheckInWindow(session, coords);
    if (windowError) return fail(windowError);

    await prisma.classSession.update({
      where: { id: classSessionId },
      data: { tutorCheckedInAt: new Date() },
    });

    revalidatePath("/", "layout");
    return ok("Checked in.");
  });
}

export async function generateAttendanceCode(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const classSessionId = String(formData.get("classSessionId") ?? "");

    const session = await prisma.classSession.findUnique({ where: { id: classSessionId } });
    if (!session) return fail("That class session no longer exists.");
    await assertOwnsOffering(user, session.courseOfferingId);

    if (session.status === "CANCELLED") {
      return fail("This session was cancelled.");
    }
    const today = startOfToday();
    if (session.date.getTime() !== today.getTime()) {
      return fail("A code can only be generated on the day of the class.");
    }
    const nowMinutes = minutesNowAtCenter();
    if (nowMinutes < session.startTime || nowMinutes > session.endTime) {
      return fail("A code can only be generated once class has started, and before it ends.");
    }

    const code = String(randomInt(100000, 1000000));
    await prisma.classSession.update({
      where: { id: classSessionId },
      data: { attendanceCode: code, attendanceCodeGeneratedAt: new Date() },
    });

    revalidatePath("/", "layout");
    return ok("Code generated — share it with the class.");
  });
}

export async function markAttendanceByCode(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const code = String(formData.get("code") ?? "").trim();
    if (!/^\d{6}$/.test(code)) return fail("Enter the 6-digit code.");

    const today = startOfToday();
    const session = await prisma.classSession.findFirst({
      where: {
        attendanceCode: code,
        date: today,
        status: { not: "CANCELLED" },
        OR: [
          { courseOffering: { enrolments: { some: { studentId: student.id, status: "ACTIVE" } } } },
          {
            sessionReplacementDetailSubstituteSessions: {
              some: { studentId: student.id, approvalRequest: { status: "APPROVED" } },
            },
          },
        ],
      },
      include: { courseOffering: { include: { subject: true } } },
    });
    if (!session) return fail("Invalid code.");

    const existing = await prisma.attendance.findUnique({
      where: { classSessionId_studentId: { classSessionId: session.id, studentId: student.id } },
    });
    if (existing) return fail("You've already marked attendance for this class.");

    const nowMinutes = minutesNowAtCenter();
    if (nowMinutes < session.startTime || nowMinutes > session.endTime) {
      return fail("This class is not currently in session.");
    }

    const minutesLate = Math.max(0, nowMinutes - session.startTime);
    const late = minutesLate > LATE_THRESHOLD_MINUTES;

    await prisma.attendance.create({
      data: {
        classSessionId: session.id,
        studentId: student.id,
        status: late ? "LATE" : "PRESENT",
        checkInAt: new Date(),
        minutesLate: minutesLate > 0 ? minutesLate : null,
        markedById: user.id,
        note: "Self-marked by code.",
      },
    });
    await creditMakeupOriginalSession(session.id, student.id);
    await announceArrival(session.id, student.id, late ? "LATE" : "PRESENT", minutesLate);

    revalidatePath("/", "layout");
    return ok(`Marked ${late ? "Late" : "Present"} for ${session.courseOffering.subject.name}.`);
  });
}
