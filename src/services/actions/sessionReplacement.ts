"use server";

import { revalidatePath } from "next/cache";
import { ApprovalKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction, requireStudentProfile } from "@/middleware/auth/guards";
import { getReschedulableSession } from "@/services/queries/student";
import { formatDate } from "@/lib/format";
import { rescheduleDecided } from "@/services/notifications/alerts";
import { fail, guarded, ok, type ActionResult } from "./result";

export async function requestSessionReplacement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);

    const originalSessionId = String(formData.get("originalSessionId") ?? "");
    const substituteSessionId = String(formData.get("substituteSessionId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!substituteSessionId) return fail("Pick a session to attend instead.");
    if (!reason) return fail("Say why you need a replacement.", { reason: "Say why you need a replacement." });

    const reschedulable = await getReschedulableSession(student.id, originalSessionId);
    if (!reschedulable) return fail("That class is not on your timetable.");
    if (substituteSessionId === originalSessionId) {
      return fail("Pick a different session from your own.");
    }
    const substitute = reschedulable.slots.find((slot) => slot.sessionId === substituteSessionId);
    if (!substitute) return fail("That session is no longer available.");

    const duplicate = await prisma.sessionReplacementDetail.findFirst({
      where: { studentId: student.id, originalSessionId, approvalRequest: { status: "PENDING" } },
    });
    if (duplicate) {
      return fail("A replacement request for that class is already awaiting approval.");
    }

    await prisma.approvalRequest.create({
      data: {
        requestKind: ApprovalKind.SESSION_REPLACEMENT,
        requesterId: user.id,
        requesterRole: user.role,
        reason,
        sessionReplacementDetails: {
          create: { studentId: student.id, originalSessionId, substituteSessionId },
        },
      },
    });

    revalidatePath("/", "layout");
    return ok("Replacement requested. An admin reviews it before it's confirmed.");
  });
}

export async function reviewSessionReplacement(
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

    const detail = await prisma.sessionReplacementDetail.findUnique({
      where: { approvalRequestId: id },
      include: {
        approvalRequest: { select: { status: true, requesterId: true } },
        substituteSession: {
          select: {
            date: true,
            courseOffering: { select: { subject: { select: { name: true } } } },
          },
        },
      },
    });
    if (!detail) return fail("That request no longer exists.");
    if (detail.approvalRequest.status !== "PENDING") return fail("That request has already been reviewed.");

    await prisma.approvalRequest.update({
      where: { id },
      data: { status: decision, reviewedById: admin.id, reviewedAt: new Date() },
    });

    await rescheduleDecided(detail.approvalRequest.requesterId, {
      approved: decision === "APPROVED",
      subject: detail.substituteSession.courseOffering.subject.name,
      date: formatDate(detail.substituteSession.date),
      requestId: id,
    });

    revalidatePath("/", "layout");
    return ok(decision === "APPROVED" ? "Replacement approved." : "Replacement rejected.");
  });
}
