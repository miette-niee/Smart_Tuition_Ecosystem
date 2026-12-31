"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertCanAccessStudent,
  requireRoleForAction,
  requireStudentProfile,
  type SessionUser,
} from "@/middleware/auth/guards";
import { DAY_NAMES, formatDate, formatTimeRange } from "@/lib/format";
import { dropScheduled, enrolledInClass } from "@/services/notifications/alerts";
import { syncClassGroupMembership } from "@/services/messaging/classGroups";
import { lockFreeSeats } from "@/services/enrolmentSeats";
import { startOfNextBillingPeriod } from "@/services/billing/periods";
import { fail, guarded, ok, type ActionResult } from "./result";

export async function resolveStudentId(
  user: SessionUser,
  formData: FormData,
): Promise<string> {
  if (user.role === Role.STUDENT) {
    return (await requireStudentProfile(user.id)).id;
  }
  const studentId = String(formData.get("studentId") ?? "");
  if (!studentId) throw new Error("MISSING_STUDENT");
  await assertCanAccessStudent(user, studentId);
  return studentId;
}

export async function enrolInCourse(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.PARENT, Role.ADMIN, Role.SYSTEM_ADMIN);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    if (!courseOfferingId) return fail("Choose a class to enrol in.");

    let studentId: string;
    try {
      studentId = await resolveStudentId(user, formData);
    } catch {
      return fail("Choose which child to enrol first.");
    }

    const offering = await prisma.courseOffering.findUnique({
      where: { id: courseOfferingId },
      include: {
        subject: { include: { gradeLevel: true } },
        _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
      },
    });
    if (!offering) return fail("That class no longer exists.");

    const existing = await prisma.enrolment.findFirst({
      where: { studentId, courseOfferingId },
      orderBy: { enrolledAt: "desc" },
    });
    if (existing?.status === "ACTIVE") {
      return fail("Already enrolled in that class.");
    }

    const fullMessage = `${offering.subject.name} is full (${offering.capacity} places). Ask the center about opening another slot.`;
    if (offering._count.enrolments >= offering.capacity) return fail(fullMessage);

    const clash = await prisma.enrolment.findFirst({
      where: {
        studentId,
        status: "ACTIVE",
        courseOffering: {
          dayOfWeek: offering.dayOfWeek,
          startTime: { lt: offering.endTime },
          endTime: { gt: offering.startTime },
        },
      },
      include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } },
    });
    if (clash) {
      return fail(
        `That clashes with ${clash.courseOffering.subject.name}, already booked at the same time.`,
      );
    }

    const enrolment = await prisma.$transaction(async (tx) => {
      if ((await lockFreeSeats(tx, courseOfferingId)) <= 0) return null;
      return existing
        ? tx.enrolment.update({
            where: { id: existing.id },
            data: { status: "ACTIVE", enrolledAt: new Date() },
            select: { id: true },
          })
        : tx.enrolment.create({
            data: { studentId, courseOfferingId },
            select: { id: true },
          });
    });
    if (!enrolment) return fail(fullMessage);

    await syncClassGroupMembership(courseOfferingId);
    await enrolledInClass(studentId, {
      subject: offering.subject.name,
      when: `${DAY_NAMES[offering.dayOfWeek]} ${formatTimeRange(offering.startTime, offering.endTime)}`,
      enrolmentId: enrolment.id,
    });

    revalidatePath("/", "layout");
    return ok(`Enrolled in ${offering.subject.name}.`);
  });
}

export async function requestDropCourse(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.PARENT);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const studentId = String(formData.get("studentId") ?? "");
    if (!studentId) return fail("Choose which child to drop the class for.");
    await assertCanAccessStudent(user, studentId);

    const enrolment = await prisma.enrolment.findFirst({
      where: { studentId, courseOfferingId },
      include: { courseOffering: { include: { subject: true } } },
      orderBy: { enrolledAt: "desc" },
    });
    if (!enrolment || enrolment.status !== "ACTIVE") {
      return fail("Not currently enrolled in that class.");
    }
    if (enrolment.pendingDropAt) {
      return fail("Already scheduled to drop.");
    }

    const effectiveAt = startOfNextBillingPeriod();

    await prisma.enrolment.update({
      where: { id: enrolment.id },
      data: { pendingDropAt: effectiveAt, dropReason: "Requested by parent" },
    });

    await dropScheduled(studentId, {
      subject: enrolment.courseOffering.subject.name,
      date: formatDate(effectiveAt),
      enrolmentId: enrolment.id,
    });

    revalidatePath("/", "layout");
    return ok(
      `${enrolment.courseOffering.subject.name} will stop on ${formatDate(effectiveAt)}. You can undo this anytime before then.`,
    );
  });
}

export async function reorderStudentClasses(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);
    const courseOfferingIds = formData.getAll("courseOfferingId").map(String);

    const owned = await prisma.enrolment.findMany({
      where: { studentId: student.id, status: "ACTIVE" },
      select: { id: true, courseOfferingId: true },
    });
    const idByCourseOfferingId = new Map(
      owned.map((row) => [row.courseOfferingId, row.id]),
    );
    if (
      courseOfferingIds.length !== idByCourseOfferingId.size ||
      courseOfferingIds.some((id) => !idByCourseOfferingId.has(id))
    ) {
      return fail("That order is out of date — refresh and try again.");
    }

    await prisma.$transaction(async (tx) => {
      for (const [position, courseOfferingId] of courseOfferingIds.entries()) {
        await tx.enrolment.update({
          where: { id: idByCourseOfferingId.get(courseOfferingId)! },
          data: { position },
        });
      }
    });

    revalidatePath("/", "layout");
    return ok("Order saved.");
  });
}

export async function cancelPendingDrop(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.PARENT);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const studentId = String(formData.get("studentId") ?? "");
    if (!studentId) return fail("Choose which child.");
    await assertCanAccessStudent(user, studentId);

    const enrolment = await prisma.enrolment.findFirst({
      where: { studentId, courseOfferingId, pendingDropAt: { not: null } },
      orderBy: { enrolledAt: "desc" },
    });
    if (!enrolment || !enrolment.pendingDropAt) {
      return fail("Nothing scheduled to drop.");
    }

    await prisma.enrolment.update({
      where: { id: enrolment.id },
      data: { pendingDropAt: null, dropReason: null },
    });

    revalidatePath("/", "layout");
    return ok("Drop cancelled — the class stays active.");
  });
}
