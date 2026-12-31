"use server";

import { revalidatePath } from "next/cache";
import { ApprovalKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { resolveStudentId } from "./enrolment";
import { classChangeDecided } from "@/services/notifications/alerts";
import { lockFreeSeats } from "@/services/enrolmentSeats";
import { syncClassGroupMembership } from "@/services/messaging/classGroups";
import { fail, guarded, ok, type ActionResult } from "./result";

export async function requestClassChange(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.PARENT);

    let studentId: string;
    try {
      studentId = await resolveStudentId(user, formData);
    } catch {
      return fail("Choose which child this change is for.");
    }

    const fromCourseOfferingId = String(formData.get("fromCourseOfferingId") ?? "");
    const toCourseOfferingId = String(formData.get("toCourseOfferingId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!fromCourseOfferingId || !toCourseOfferingId) {
      return fail("Choose the class to move to.");
    }
    if (!reason) return fail("Say why you'd like to change.", { reason: "Say why you'd like to change." });

    const [fromEnrolment, toOffering] = await Promise.all([
      prisma.enrolment.findFirst({
        where: { studentId, courseOfferingId: fromCourseOfferingId },
        orderBy: { enrolledAt: "desc" },
        include: { courseOffering: { select: { subjectId: true, subject: { select: { name: true } } } } },
      }),
      prisma.courseOffering.findUnique({
        where: { id: toCourseOfferingId },
        include: {
          subject: { select: { name: true } },
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
      }),
    ]);

    if (!fromEnrolment || fromEnrolment.status !== "ACTIVE") {
      return fail("Not currently enrolled in that class.");
    }
    if (!toOffering) return fail("That class no longer exists.");
    if (toOffering.subjectId !== fromEnrolment.courseOffering.subjectId) {
      return fail("Change Class only moves within the same subject.");
    }
    if (toCourseOfferingId === fromCourseOfferingId) {
      return fail("That is the class already enrolled in.");
    }
    if (toOffering._count.enrolments >= toOffering.capacity) {
      return fail(`${toOffering.subject.name} is full at that time.`);
    }

    const duplicate = await prisma.classChangeDetail.findFirst({
      where: { studentId, fromCourseOfferingId, approvalRequest: { status: "PENDING" } },
    });
    if (duplicate) {
      return fail("There is already a change request awaiting review for this class.");
    }

    await prisma.approvalRequest.create({
      data: {
        requestKind: ApprovalKind.CLASS_CHANGE,
        requesterId: user.id,
        requesterRole: user.role,
        reason,
        classChangeDetails: {
          create: { studentId, fromCourseOfferingId, toCourseOfferingId },
        },
      },
    });

    revalidatePath("/", "layout");
    return ok("Change requested. An admin reviews it against the timetable before anything moves.");
  });
}

export async function reviewClassChange(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    const decision = String(formData.get("decision") ?? "");
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return fail("That decision could not be read.");
    }

    const detail = await prisma.classChangeDetail.findUnique({
      where: { approvalRequestId: id },
      include: {
        approvalRequest: { select: { status: true } },
        fromCourseOffering: { select: { subject: { select: { name: true } } } },
        toCourseOffering: {
          select: {
            id: true,
            capacity: true,
            dayOfWeek: true,
            startTime: true,
            endTime: true,
            subject: { select: { name: true } },
            _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
          },
        },
      },
    });
    if (!detail) return fail("That request no longer exists.");
    if (detail.approvalRequest.status !== "PENDING") return fail("That request has already been reviewed.");

    if (decision === "REJECTED") {
      await prisma.approvalRequest.update({
        where: { id },
        data: { status: "REJECTED", reviewedById: admin.id, reviewedAt: new Date() },
      });
      await classChangeDecided(detail.studentId, {
        approved: false,
        subject: detail.toCourseOffering.subject.name,
        requestId: id,
      });

      revalidatePath("/", "layout");
      return ok("Request rejected.");
    }

    const to = detail.toCourseOffering;

    const fullMessage = `${to.subject.name} is now full at that time. Ask the student to pick another slot.`;
    if (to._count.enrolments >= to.capacity) return fail(fullMessage);

    const clash = await prisma.enrolment.findFirst({
      where: {
        studentId: detail.studentId,
        status: "ACTIVE",
        courseOfferingId: { not: detail.fromCourseOfferingId },
        courseOffering: {
          dayOfWeek: to.dayOfWeek,
          startTime: { lt: to.endTime },
          endTime: { gt: to.startTime },
        },
      },
      include: { courseOffering: { select: { subject: { select: { name: true } } } } },
    });
    if (clash) {
      return fail(
        `That slot now clashes with ${clash.courseOffering.subject.name}, already on the student's timetable.`,
      );
    }

    const [fromRow, toRow] = await Promise.all([
      prisma.enrolment.findFirst({
        where: { studentId: detail.studentId, courseOfferingId: detail.fromCourseOfferingId },
        orderBy: { enrolledAt: "desc" },
      }),
      prisma.enrolment.findFirst({
        where: { studentId: detail.studentId, courseOfferingId: detail.toCourseOfferingId },
        orderBy: { enrolledAt: "desc" },
      }),
    ]);
    if (!fromRow) return fail("That enrolment no longer exists.");

    const moved = await prisma.$transaction(async (tx) => {
      if ((await lockFreeSeats(tx, detail.toCourseOfferingId)) <= 0) return false;
      await tx.enrolment.update({
        where: { id: fromRow.id },
        data: {
          status: "DROPPED",
          droppedAt: new Date(),
          dropReason: `Changed to ${to.subject.name} at the approved new time.`,
        },
      });
      if (toRow) {
        await tx.enrolment.update({
          where: { id: toRow.id },
          data: { status: "ACTIVE", enrolledAt: new Date(), droppedAt: null, dropReason: null },
        });
      } else {
        await tx.enrolment.create({
          data: { studentId: detail.studentId, courseOfferingId: detail.toCourseOfferingId },
        });
      }
      await tx.approvalRequest.update({
        where: { id },
        data: { status: "APPROVED", reviewedById: admin.id, reviewedAt: new Date() },
      });
      return true;
    });
    if (!moved) return fail(fullMessage);

    await syncClassGroupMembership(detail.fromCourseOfferingId);
    await syncClassGroupMembership(detail.toCourseOfferingId);
    await classChangeDecided(detail.studentId, {
      approved: true,
      subject: to.subject.name,
      requestId: id,
    });

    revalidatePath("/", "layout");
    return ok("Approved. The student's enrolment has moved to the new slot.");
  });
}
