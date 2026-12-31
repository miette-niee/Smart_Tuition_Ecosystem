"use server";

import { revalidatePath } from "next/cache";
import { ApprovalKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertOwnsOffering,
  requireRoleForAction,
  requireStudentProfile,
} from "@/middleware/auth/guards";
import {
  replacementRequestSchema,
  replacementReviewSchema,
} from "@/models/validation/schemas";
import { timeToMinutes } from "@/lib/format";
import { closureReason } from "@/services/leave/closures";
import { formatDate, formatTimeRange } from "@/lib/format";
import { bestEffort } from "@/services/notifications/emit";
import { replacementAutoRejected, replacementScheduled } from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

export async function requestReplacement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(
      Role.TUTOR,
      Role.STUDENT,
      Role.ADMIN,
      Role.SYSTEM_ADMIN,
    );

    const parsed = replacementRequestSchema.safeParse({
      originalSessionId: formData.get("originalSessionId"),
      proposedDate: formData.get("proposedDate"),
      proposedStartTime: formData.get("proposedStartTime"),
      proposedEndTime: formData.get("proposedEndTime"),
      proposedRoom: formData.get("proposedRoom") || undefined,
      reason: formData.get("reason") ?? "",
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const session = await prisma.classSession.findUnique({
      where: { id: parsed.data.originalSessionId },
    });
    if (!session) return fail("That class session no longer exists.");

    if (user.role === Role.TUTOR) {
      await assertOwnsOffering(user, session.courseOfferingId);
    } else if (user.role === Role.STUDENT) {
      const student = await requireStudentProfile(user.id);
      const enrolled = await prisma.enrolment.findFirst({
        where: {
          studentId: student.id,
          status: "ACTIVE",
          courseOfferingId: session.courseOfferingId,
        },
        select: { id: true },
      });
      if (!enrolled) return fail("That class is not on your timetable.");
    }

    const duplicate = await prisma.replacementClassDetail.findFirst({
      where: { originalSessionId: session.id, approvalRequest: { status: "PENDING" } },
    });
    if (duplicate) {
      return fail(
        "A replacement request for that class is already awaiting approval.",
      );
    }

    const proposedDate = new Date(`${parsed.data.proposedDate}T00:00:00.000Z`);

    const closure = await closureReason(proposedDate);
    if (closure) {
      return fail("Check the fields below.", {
        proposedDate: `The center is ${closure} that day. Pick a different date.`,
      });
    }

    await prisma.approvalRequest.create({
      data: {
        requestKind: ApprovalKind.REPLACEMENT_CLASS,
        requesterId: user.id,
        requesterRole: user.role,
        reason: parsed.data.reason || "",
        replacementClassDetails: {
          create: {
            originalSessionId: session.id,
            proposedDate,
            proposedStartTime: timeToMinutes(parsed.data.proposedStartTime),
            proposedEndTime: timeToMinutes(parsed.data.proposedEndTime),
            proposedRoomId: parsed.data.proposedRoom || null,
          },
        },
      },
    });

    revalidatePath("/", "layout");
    return ok("Replacement requested. An admin will review it.");
  });
}

async function subjectNameForOffering(courseOfferingId: string): Promise<string> {
  const offering = await prisma.courseOffering.findUnique({
    where: { id: courseOfferingId },
    select: { subject: { select: { name: true } } },
  });
  return offering?.subject.name ?? "your class";
}

async function announceReplacementAutoRejection(requestId: string): Promise<void> {
  try {
    const rejected = await prisma.replacementClassDetail.findUnique({
      where: { approvalRequestId: requestId },
      select: {
        approvalRequest: { select: { requesterId: true } },
        originalSession: {
          select: { courseOffering: { select: { subject: { select: { name: true } } } } },
        },
      },
    });
    if (!rejected) return;
    await replacementAutoRejected(rejected.approvalRequest.requesterId, {
      subject: rejected.originalSession.courseOffering.subject.name,
      requestId,
    });
  } catch (error) {
    console.error("Could not send the announceReplacementAutoRejection notification:", error);
  }
}

export async function reviewReplacementRequest(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = replacementReviewSchema.safeParse({
      id: formData.get("id"),
      decision: formData.get("decision"),
    });
    if (!parsed.success) return fail("That decision could not be read.");

    const id = parsed.data.id;
    const detail = await prisma.replacementClassDetail.findUnique({
      where: { approvalRequestId: id },
      include: {
        approvalRequest: { select: { status: true } },
        originalSession: {
          include: {
            courseOffering: {
              select: { id: true, tutorId: true, roomId: true },
            },
          },
        },
      },
    });
    if (!detail) return fail("That request no longer exists.");
    if (detail.approvalRequest.status !== "PENDING") {
      return fail("That request has already been reviewed.");
    }

    if (parsed.data.decision === "REJECTED") {
      await prisma.approvalRequest.update({
        where: { id },
        data: {
          status: "REJECTED",
          reviewedById: admin.id,
          reviewedAt: new Date(),
        },
      });
      revalidatePath("/", "layout");
      return ok("Request rejected.");
    }

    const offering = detail.originalSession.courseOffering;

    const closure = await closureReason(detail.proposedDate);
    if (closure) {
      return fail(
        `The center is ${closure} that day. Ask for a different date.`,
      );
    }

    const sameClassClash = await prisma.classSession.findFirst({
      where: {
        courseOfferingId: offering.id,
        date: detail.proposedDate,
      },
    });
    if (sameClassClash) {
      return fail(
        "That class already has a session on the proposed date. Ask for a different date.",
      );
    }

    const chosenRoomId = detail.proposedRoomId || offering.roomId;
    const chosenRoom = chosenRoomId
      ? await prisma.room.findUnique({ where: { id: chosenRoomId }, select: { name: true } })
      : null;

    const overlapping = await prisma.classSession.findMany({
      where: {
        date: detail.proposedDate,
        status: { not: "CANCELLED" },
        startTime: { lt: detail.proposedEndTime },
        endTime: { gt: detail.proposedStartTime },
        courseOfferingId: { not: offering.id },
        OR: [
          { courseOffering: { tutorId: offering.tutorId } },
          ...(chosenRoomId
            ? [
                { roomId: chosenRoomId },
                { roomId: null, courseOffering: { roomId: chosenRoomId } },
              ]
            : []),
        ],
      },
      select: {
        startTime: true,
        endTime: true,
        roomId: true,
        courseOffering: {
          select: {
            roomId: true,
            tutorId: true,
            subject: { select: { name: true } },
            tutor: { select: { user: { select: { name: true } } } },
          },
        },
      },
    });

    const tutorClash = overlapping.find(
      (session) => session.courseOffering.tutorId === offering.tutorId,
    );
    if (tutorClash) {
      return fail(
        `${tutorClash.courseOffering.tutor.user.name} already teaches ${tutorClash.courseOffering.subject.name} at that time on the proposed date. Pick a different time.`,
      );
    }

    const roomClash = chosenRoomId
      ? overlapping.find(
          (session) => (session.roomId ?? session.courseOffering.roomId) === chosenRoomId,
        )
      : undefined;
    if (roomClash) {
      return fail(
        `${chosenRoom?.name ?? "That room"} is already booked for ${roomClash.courseOffering.subject.name} at that time on the proposed date. Pick a different room or time.`,
      );
    }

    const competitors = await prisma.replacementClassDetail.findMany({
      where: {
        approvalRequestId: { not: id },
        approvalRequest: { status: "PENDING" },
        proposedDate: detail.proposedDate,
        proposedStartTime: { lt: detail.proposedEndTime },
        proposedEndTime: { gt: detail.proposedStartTime },
        originalSession: {
          courseOffering: {
            OR: [
              { tutorId: offering.tutorId },
              ...(chosenRoomId ? [{ roomId: chosenRoomId }] : []),
            ],
          },
        },
      },
      select: { approvalRequestId: true },
    });

    let replacementSessionId = "";
    await prisma.$transaction(async (tx) => {
      await tx.classSession.update({
        where: { id: detail.originalSessionId },
        data: { status: "CANCELLED" },
      });
      const replacement = await tx.classSession.create({
        data: {
          courseOfferingId: offering.id,
          date: detail.proposedDate,
          startTime: detail.proposedStartTime,
          endTime: detail.proposedEndTime,
          replacementForSessionId: detail.originalSessionId,
          roomId: detail.proposedRoomId,
        },
        select: { id: true },
      });
      replacementSessionId = replacement.id;
      await tx.approvalRequest.update({
        where: { id },
        data: {
          status: "APPROVED",
          reviewedById: admin.id,
          reviewedAt: new Date(),
        },
      });
      if (competitors.length > 0) {
        await tx.approvalRequest.updateMany({
          where: { id: { in: competitors.map((row) => row.approvalRequestId) } },
          data: {
            status: "REJECTED",
            reviewedById: admin.id,
            reviewedAt: new Date(),
            reviewNote:
              "Auto-rejected: the tutor or room was booked by another approved replacement for that time.",
          },
        });
      }
    });

    await bestEffort(async () => {
      await replacementScheduled(offering.id, {
        subject: await subjectNameForOffering(offering.id),
        date: formatDate(detail.proposedDate),
        time: formatTimeRange(detail.proposedStartTime, detail.proposedEndTime),
        sessionId: replacementSessionId,
      });
    });
    for (const competitor of competitors) {
      await announceReplacementAutoRejection(competitor.approvalRequestId);
    }

    revalidatePath("/", "layout");
    return ok(
      competitors.length > 0
        ? `Approved. The replacement class is on the timetable, and ${competitors.length} competing request${competitors.length === 1 ? "" : "s"} for the same slot were auto-rejected.`
        : "Approved. The replacement class is on the timetable and enrolled students will see it.",
    );
  });
}
