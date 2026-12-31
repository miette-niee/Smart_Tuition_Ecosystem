"use server";

import { revalidatePath } from "next/cache";
import { ApprovalKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction, requireTutorProfile } from "@/middleware/auth/guards";
import {
  teachingRequestReviewSchema,
  teachingRequestSchema,
  tutorSubjectRemoveSchema,
} from "@/models/validation/schemas";
import { subjectAssigned, teachingRequestDecided } from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

export async function requestToTeachSubject(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const tutor = await requireTutorProfile(user.id);

    const parsed = teachingRequestSchema.safeParse({
      subjectId: formData.get("subjectId"),
      reason: formData.get("reason"),
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const alreadyAssigned = await prisma.tutorSubject.findUnique({
      where: {
        tutorId_subjectId: { tutorId: tutor.id, subjectId: parsed.data.subjectId },
      },
    });
    if (alreadyAssigned) return fail("You are already approved to teach that subject.");

    const pending = await prisma.subjectTeachingDetail.findFirst({
      where: {
        tutorId: tutor.id,
        subjectId: parsed.data.subjectId,
        approvalRequest: { status: "PENDING" },
      },
    });
    if (pending) return fail("You already have a pending request for that subject.");

    await prisma.approvalRequest.create({
      data: {
        requestKind: ApprovalKind.SUBJECT_TEACHING,
        requesterId: user.id,
        requesterRole: user.role,
        reason: parsed.data.reason,
        subjectTeachingDetails: {
          create: { tutorId: tutor.id, subjectId: parsed.data.subjectId },
        },
      },
    });

    revalidatePath("/tutor", "layout");
    return ok("Request sent. You'll see the admin's decision here.");
  });
}

export async function withdrawTeachingRequest(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const tutor = await requireTutorProfile(user.id);
    const id = String(formData.get("id") ?? "");

    const detail = await prisma.subjectTeachingDetail.findFirst({
      where: { approvalRequestId: id, tutorId: tutor.id },
      include: { approvalRequest: { select: { status: true } } },
    });
    if (!detail) return fail("That request no longer exists.");
    if (detail.approvalRequest.status !== "PENDING") {
      return fail("A request that has already been reviewed cannot be unsubmitted.");
    }

    await prisma.approvalRequest.delete({ where: { id: detail.approvalRequestId } });
    revalidatePath("/tutor", "layout");
    return ok("Request unsubmitted.");
  });
}

async function announceSubjectAssignment(
  tutorId: string,
  subjectIds: string[],
  ref: string,
): Promise<void> {
  try {
    const [tutor, subjects] = await Promise.all([
      prisma.tutorProfile.findUnique({ where: { id: tutorId }, select: { userId: true } }),
      prisma.subject.findMany({ where: { id: { in: subjectIds } }, select: { id: true, name: true } }),
    ]);
    if (!tutor) return;
    for (const subject of subjects) {
      await subjectAssigned(tutor.userId, { subject: subject.name, ref: `${ref}:${subject.id}` });
    }
  } catch (error) {
    console.error("Could not send the announceSubjectAssignment notification:", error);
  }
}

export async function reviewTeachingRequest(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = teachingRequestReviewSchema.safeParse({
      id: formData.get("id"),
      decision: formData.get("decision"),
      reviewNote: formData.get("reviewNote") ?? undefined,
    });
    if (!parsed.success) return fail("That decision could not be read.");

    const detail = await prisma.subjectTeachingDetail.findUnique({
      where: { approvalRequestId: parsed.data.id },
      include: { approvalRequest: { select: { status: true } } },
    });
    if (!detail) return fail("That request no longer exists.");
    if (detail.approvalRequest.status !== "PENDING") return fail("That request has already been reviewed.");

    if (parsed.data.decision === "APPROVED") {
      await prisma.$transaction(async (tx) => {
        await tx.approvalRequest.update({
          where: { id: detail.approvalRequestId },
          data: {
            status: "APPROVED",
            reviewedById: admin.id,
            reviewedAt: new Date(),
            reviewNote: parsed.data.reviewNote || null,
          },
        });
        await tx.tutorSubject.upsert({
          where: {
            tutorId_subjectId: { tutorId: detail.tutorId, subjectId: detail.subjectId },
          },
          create: { tutorId: detail.tutorId, subjectId: detail.subjectId },
          update: {},
        });
      });
    } else {
      await prisma.approvalRequest.update({
        where: { id: detail.approvalRequestId },
        data: {
          status: "REJECTED",
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewNote: parsed.data.reviewNote || null,
        },
      });
    }

    const [tutor, subject] = await Promise.all([
      prisma.tutorProfile.findUnique({ where: { id: detail.tutorId }, select: { userId: true } }),
      prisma.subject.findUnique({ where: { id: detail.subjectId }, select: { name: true } }),
    ]);
    if (tutor && subject) {
      await teachingRequestDecided(tutor.userId, {
        approved: parsed.data.decision === "APPROVED",
        subject: subject.name,
        requestId: detail.approvalRequestId,
      });
    }

    revalidatePath("/admin", "layout");
    return ok(
      parsed.data.decision === "APPROVED" ? "Subject approved." : "Request rejected.",
    );
  });
}


export async function assignTutorSubjects(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const tutorId = String(formData.get("tutorId") ?? "");
    const subjectIds = formData.getAll("subjectIds").map(String);
    if (!tutorId) return fail("That tutor could not be read.");
    if (subjectIds.length === 0) return fail("Tick at least one subject.");

    await prisma.tutorSubject.createMany({
      data: subjectIds.map((subjectId) => ({ tutorId, subjectId })),
      skipDuplicates: true,
    });

    await announceSubjectAssignment(tutorId, subjectIds, "assign");

    revalidatePath("/admin", "layout");
    return ok(`${subjectIds.length} subject${subjectIds.length === 1 ? "" : "s"} assigned.`);
  });
}

export async function removeTutorSubject(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = tutorSubjectRemoveSchema.safeParse({ id: formData.get("id") });
    if (!parsed.success) return fail("That could not be read.");

    const link = await prisma.tutorSubject.findUnique({ where: { id: parsed.data.id } });
    if (!link) return fail("That assignment no longer exists.");

    const activeClass = await prisma.courseOffering.findFirst({
      where: { tutorId: link.tutorId, subjectId: link.subjectId, deletedAt: null },
      select: { id: true },
    });
    if (activeClass) {
      return fail(
        "This tutor still has a class in this subject — delete or reassign it first.",
      );
    }

    await prisma.tutorSubject.delete({ where: { id: link.id } });

    revalidatePath("/admin", "layout");
    return ok("Subject removed.");
  });
}
