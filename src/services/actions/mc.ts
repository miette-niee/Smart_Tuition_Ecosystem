"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApprovalKind, AttachmentOwner, RequestStatus, Role, type DayPart } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertCanAccessStudent,
  isAdminRole,
  requireRoleForAction,
  AuthorizationError,
} from "@/middleware/auth/guards";
import { mcApplicationSchema, mcReviewSchema } from "@/models/validation/schemas";
import {
  coversSession,
  hasEnoughLeave,
  isStale,
  workingDaysBetween,
} from "@/services/leave/rules";
import { loadClosedDates } from "@/services/leave/closures";
import { startOfToday } from "@/services/queries/common";
import { checkMCUpload } from "@/lib/uploads";
import { attachFile } from "@/services/files/attachments";
import { formatDate, formatTimeRange } from "@/lib/format";
import {
  coverApplicationDecided,
  coverAssignedToTutor,
  leaveAutoRejected,
  leaveDecided,
} from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";
import { safeReturnTo } from "./returnTo";

function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export async function submitMCApplication(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await guarded(async () => {
    const user = await requireRoleForAction(
      Role.STUDENT,
      Role.TUTOR,
      Role.DRIVER,
      Role.PARENT,
      Role.ADMIN,
      Role.SYSTEM_ADMIN,
    );

    const parsed = mcApplicationSchema.safeParse({
      dateFrom: formData.get("dateFrom"),
      dateTo: formData.get("dateTo"),
      reason: formData.get("reason"),
      onBehalfOfStudentId: formData.get("onBehalfOfStudentId") || undefined,
    });

    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const attachment = formData.get("attachment");
    const hasAttachment = attachment instanceof File && attachment.size > 0;
    if (hasAttachment) {
      const uploadError = await checkMCUpload(attachment as File);
      if (uploadError) {
        return fail("Check the fields below.", { attachment: uploadError });
      }
    }

    const { onBehalfOfStudentId } = parsed.data;

    if (onBehalfOfStudentId) {
      await assertCanAccessStudent(user, onBehalfOfStudentId);
    } else if (user.role === Role.PARENT) {
      return fail("Choose which child this MC is for.");
    }

    const rawDayPart = String(formData.get("dayPart") ?? "FULL");
    const dayPart: DayPart = (["FULL", "AM", "PM"] as const).includes(
      rawDayPart as DayPart,
    )
      ? (rawDayPart as DayPart)
      : "FULL";

    const isStaff =
      user.role === Role.TUTOR ||
      user.role === Role.DRIVER ||
      isAdminRole(user.role);
    let leaveTypeId: string | null = null;

    if (isStaff) {
      const requested = String(formData.get("leaveTypeId") ?? "");
      if (!requested) {
        return fail("Choose which leave this comes out of.", {
          leaveTypeId: "Pick a leave type.",
        });
      }
      const type = await prisma.leaveType.findFirst({
        where: { id: requested, isActive: true },
        select: { id: true },
      });
      if (!type) {
        return fail("That leave type is not available.", {
          leaveTypeId: "Pick one from the list.",
        });
      }
      leaveTypeId = type.id;
    }

    const request = await prisma.approvalRequest.create({
      data: {
        requestKind: ApprovalKind.LEAVE,
        requesterId: user.id,
        requesterRole: user.role,
        reason: parsed.data.reason,
        leaveRequestDetails: {
          create: {
            onBehalfOfStudentId: onBehalfOfStudentId ?? null,
            leaveTypeId,
            dayPart,
            dateFrom: toUtcDate(parsed.data.dateFrom),
            dateTo: toUtcDate(parsed.data.dateTo),
          },
        },
      },
    });

    if (hasAttachment) {
      await attachFile({
        ownerType: AttachmentOwner.APPROVAL_REQUEST,
        ownerId: request.id,
        kind: "mc",
        file: attachment as File,
        uploadedById: user.id,
      });
    }

    revalidatePath("/", "layout");
    return ok("MC submitted. You'll see the decision here once an admin reviews it.");
  });

  const returnTo = safeReturnTo(formData.get("returnTo"));
  if (result.ok && returnTo) redirect(returnTo);

  return result;
}

function findLeaveApplication(id: string, select?: { applicant?: boolean; leaveType?: boolean }) {
  return prisma.leaveRequestDetail.findUnique({
    where: { approvalRequestId: id },
    include: {
      approvalRequest: select?.applicant ? { include: { requester: true } } : true,
      leaveType: select?.leaveType ?? false,
    },
  });
}

function leaveDateRange(from: Date, to: Date): string {
  const start = formatDate(from);
  const end = formatDate(to);
  return start === end ? start : `${start} to ${end}`;
}

async function announceCoverAssignment(coverId: string, tutorId: string): Promise<void> {
  try {
    const [cover, tutor] = await Promise.all([
      prisma.mCCover.findUnique({
        where: { id: coverId },
        select: {
          classSession: {
            select: {
              date: true,
              startTime: true,
              endTime: true,
              courseOffering: { select: { subject: { select: { name: true } } } },
            },
          },
        },
      }),
      prisma.tutorProfile.findUnique({ where: { id: tutorId }, select: { userId: true } }),
    ]);
    if (!cover || !tutor) return;

    const session = cover.classSession;
    await coverAssignedToTutor(tutor.userId, {
      subject: session.courseOffering.subject.name,
      date: formatDate(session.date),
      time: formatTimeRange(session.startTime, session.endTime),
      coverId,
    });
  } catch (error) {
    console.error("Could not send the announceCoverAssignment notification:", error);
  }
}

async function announceCoverDecision(
  bidId: string,
  tutorId: string,
  approved: boolean,
): Promise<void> {
  try {
    const [bid, tutor] = await Promise.all([
      prisma.mcCoverBidDetail.findUnique({
        where: { approvalRequestId: bidId },
        select: {
          cover: {
            select: {
              classSession: {
                select: {
                  date: true,
                  courseOffering: { select: { subject: { select: { name: true } } } },
                },
              },
            },
          },
        },
      }),
      prisma.tutorProfile.findUnique({ where: { id: tutorId }, select: { userId: true } }),
    ]);
    if (!bid || !tutor) return;

    const session = bid.cover.classSession;
    await coverApplicationDecided(tutor.userId, {
      approved,
      subject: session.courseOffering.subject.name,
      date: formatDate(session.date),
      bidId,
    });
  } catch (error) {
    console.error("Could not send the announceCoverDecision notification:", error);
  }
}

export async function reviewMCApplication(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = mcReviewSchema.safeParse({
      id: formData.get("id"),
      decision: formData.get("decision"),
      reviewNote: formData.get("reviewNote") ?? undefined,
    });
    if (!parsed.success) return fail("That decision could not be read.");

    const detail = await findLeaveApplication(parsed.data.id, { leaveType: true });
    if (!detail) return fail("That MC application no longer exists.");
    const application = detail.approvalRequest;
    if (application.status !== RequestStatus.PENDING) {
      return fail("That application has already been reviewed.");
    }

    if (!application.reopenedAt && isStale(detail.dateFrom, startOfToday())) {
      await prisma.approvalRequest.update({
        where: { id: application.id },
        data: {
          status: RequestStatus.REJECTED,
          autoResolved: true,
          reviewedAt: new Date(),
          reviewNote: "Automatically rejected: the requested date passed before this was reviewed.",
        },
      });
      return fail("That request's date already passed, so it was automatically rejected instead.");
    }

    const note = (parsed.data.reviewNote ?? "").trim();

    if (parsed.data.decision === "REJECTED" && note.length < 5) {
      return fail("Say why this is being rejected.", {
        reviewNote: "The applicant sees this — give them a reason.",
      });
    }

    const days = workingDaysBetween(
      detail.dateFrom,
      detail.dateTo,
      detail.dayPart,
      await loadClosedDates(detail.dateFrom, detail.dateTo),
    );

    if (
      parsed.data.decision === "APPROVED" &&
      application.requesterRole === Role.TUTOR &&
      formData.get("allowUncovered") !== "on"
    ) {
      const uncovered = await countUnarrangedSessions(application.id);
      if (uncovered > 0) {
        return fail(
          `${uncovered} class${uncovered === 1 ? "" : "es"} in that window have no replacement arranged. Ask the tutor to raise one, or tick "approve anyway" and assign cover yourself.`,
          { allowUncovered: "Tick this to approve without a replacement." },
        );
      }
    }

    if (parsed.data.decision === "APPROVED" && detail.leaveTypeId) {
      const balance = await prisma.leaveBalance.findUnique({
        where: {
          userId_leaveTypeId_year: {
            userId: application.requesterId,
            leaveTypeId: detail.leaveTypeId,
            year: detail.dateFrom.getUTCFullYear(),
          },
        },
      });

      const check = hasEnoughLeave(
        balance
          ? { entitled: Number(balance.entitled), used: Number(balance.used) }
          : null,
        detail.leaveType
          ? {
              isPaid: detail.leaveType.isPaid,
              defaultDays: Number(detail.leaveType.defaultDays),
              label: detail.leaveType.label,
            }
          : null,
        days,
      );
      if (!check.ok) return fail(check.reason!);

      if (balance) {
        await prisma.leaveBalance.update({
          where: { id: balance.id },
          data: { used: { increment: days } },
        });
      }
    }

    await prisma.approvalRequest.update({
      where: { id: application.id },
      data: {
        status: parsed.data.decision,
        reviewedById: admin.id,
        reviewedAt: new Date(),
        reviewNote: note || null,
      },
    });
    await prisma.leaveRequestDetail.update({
      where: { approvalRequestId: application.id },
      data: { daysDeducted: parsed.data.decision === "APPROVED" ? days : null },
    });

    if (parsed.data.decision === "APPROVED") {
      await excuseOverlappingSessions(application.id);
      await createCoverForTutor(application.id);
    }

    await leaveDecided(application.requesterId, {
      approved: parsed.data.decision === "APPROVED",
      dates: leaveDateRange(detail.dateFrom, detail.dateTo),
      note: note || null,
      requestId: application.id,
    });

    revalidatePath("/", "layout");
    return ok(
      parsed.data.decision === "APPROVED"
        ? "Approved. Overlapping classes are now marked excused."
        : "Rejected.",
    );
  });
}

async function countUnarrangedSessions(applicationId: string): Promise<number> {
  const detail = await prisma.leaveRequestDetail.findUnique({
    where: { approvalRequestId: applicationId },
    select: {
      dateFrom: true,
      dateTo: true,
      dayPart: true,
      approvalRequest: { select: { requesterId: true } },
    },
  });
  if (!detail) return 0;

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: detail.approvalRequest.requesterId },
    select: { id: true },
  });
  if (!tutor) return 0;

  const sessions = await prisma.classSession.findMany({
    where: {
      date: { gte: detail.dateFrom, lte: detail.dateTo },
      status: { not: "CANCELLED" },
      courseOffering: { tutorId: tutor.id },
      replacementClassDetailOriginalSessions: {
        none: { approvalRequest: { status: { not: RequestStatus.REJECTED } } },
      },
    },
    select: { id: true, startTime: true },
  });

  return sessions.filter((session) =>
    coversSession(detail.dayPart, session.startTime),
  ).length;
}

export async function assignCover(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const coverId = String(formData.get("coverId") ?? "");
    const tutorId = String(formData.get("coverTutorId") ?? "");

    const cover = await prisma.mCCover.findUnique({
      where: { id: coverId },
      select: {
        id: true,
        classSession: {
          select: {
            date: true,
            startTime: true,
            endTime: true,
            courseOffering: { select: { tutorId: true } },
          },
        },
      },
    });
    if (!cover) return fail("That cover slot no longer exists.");

    if (!tutorId) {
      await prisma.mCCover.update({
        where: { id: coverId },
        data: { coverTutorId: null, assignedById: null, assignedAt: null },
      });
      revalidatePath("/", "layout");
      return ok("Cover cleared. The class still needs somebody.");
    }

    if (tutorId === cover.classSession.courseOffering.tutorId) {
      return fail("That is the tutor who is away.");
    }

    const session = cover.classSession;
    const clash = await prisma.courseOffering.findFirst({
      where: {
        tutorId,
        deletedAt: null,
        dayOfWeek: session.date.getUTCDay(),
        startTime: { lt: session.endTime },
        endTime: { gt: session.startTime },
      },
      select: { subject: { select: { name: true } } },
    });
    if (clash) {
      return fail(
        `They already teach ${clash.subject.name} at that time. Pick somebody else.`,
      );
    }

    await prisma.mCCover.update({
      where: { id: coverId },
      data: {
        coverTutorId: tutorId,
        assignedById: admin.id,
        assignedAt: new Date(),
      },
    });
    await announceCoverAssignment(coverId, tutorId);

    revalidatePath("/", "layout");
    return ok("Cover assigned. The class has somebody in front of it.");
  });
}

export async function reopenMCApplication(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");

    const detail = await prisma.leaveRequestDetail.findUnique({
      where: { approvalRequestId: id },
      select: {
        leaveTypeId: true,
        dateFrom: true,
        daysDeducted: true,
        approvalRequest: { select: { id: true, status: true, requesterId: true } },
      },
    });
    if (!detail) return fail("That MC application no longer exists.");
    if (detail.approvalRequest.status === RequestStatus.PENDING) {
      return fail("That application is already pending.");
    }

    if (detail.leaveTypeId && detail.daysDeducted) {
      const balance = await prisma.leaveBalance.findUnique({
        where: {
          userId_leaveTypeId_year: {
            userId: detail.approvalRequest.requesterId,
            leaveTypeId: detail.leaveTypeId,
            year: detail.dateFrom.getUTCFullYear(),
          },
        },
      });
      if (balance) {
        await prisma.leaveBalance.update({
          where: { id: balance.id },
          data: { used: { decrement: Number(detail.daysDeducted) } },
        });
      }
    }

    await prisma.attendance.deleteMany({
      where: {
        note: "Auto-excused by approved MC.",
        markedById: null,
        classSession: {
          date: { gte: detail.dateFrom },
        },
      },
    });

    await prisma.mCCover.deleteMany({ where: { leaveRequestId: id } });

    await prisma.approvalRequest.update({
      where: { id },
      data: {
        status: RequestStatus.PENDING,
        reviewedById: null,
        reviewedAt: null,
        reviewNote: null,
        autoResolved: false,
        reopenedAt: new Date(),
      },
    });
    await prisma.leaveRequestDetail.update({
      where: { approvalRequestId: id },
      data: { daysDeducted: null },
    });

    revalidatePath("/", "layout");
    return ok("Back in the pending queue for another decision.");
  });
}

export async function autoRejectStaleRequests(): Promise<number> {
  const today = startOfToday();

  const stale = await prisma.leaveRequestDetail.findMany({
    where: {
      approvalRequest: {
        requestKind: ApprovalKind.LEAVE,
        status: RequestStatus.PENDING,
        reopenedAt: null,
      },
      dateFrom: { lt: today },
    },
    select: { approvalRequestId: true, dateFrom: true },
  });

  const expired = stale.filter((row) => isStale(row.dateFrom, today));
  if (expired.length === 0) return 0;

  await prisma.approvalRequest.updateMany({
    where: { id: { in: expired.map((row) => row.approvalRequestId) } },
    data: {
      status: RequestStatus.REJECTED,
      autoResolved: true,
      reviewedAt: new Date(),
      reviewNote:
        "Automatically rejected: the requested date passed before this was reviewed.",
    },
  });

  const closed = await prisma.leaveRequestDetail.findMany({
    where: { approvalRequestId: { in: expired.map((row) => row.approvalRequestId) } },
    select: {
      dateFrom: true,
      dateTo: true,
      approvalRequest: { select: { id: true, requesterId: true } },
    },
  });
  for (const row of closed) {
    await leaveAutoRejected(row.approvalRequest.requesterId, {
      dates: leaveDateRange(row.dateFrom, row.dateTo),
      requestId: row.approvalRequest.id,
    });
  }

  return expired.length;
}

async function createCoverForTutor(applicationId: string) {
  const detail = await prisma.leaveRequestDetail.findUnique({
    where: { approvalRequestId: applicationId },
    select: {
      dateFrom: true,
      dateTo: true,
      dayPart: true,
      approvalRequest: { select: { id: true, requesterId: true, requesterRole: true } },
    },
  });
  if (!detail || detail.approvalRequest.requesterRole !== Role.TUTOR) return;

  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId: detail.approvalRequest.requesterId },
    select: { id: true },
  });
  if (!tutor) return;

  const sessions = await prisma.classSession.findMany({
    where: {
      date: { gte: detail.dateFrom, lte: detail.dateTo },
      status: { not: "CANCELLED" },
      courseOffering: { tutorId: tutor.id },
    },
    select: { id: true, startTime: true },
  });

  const affected = sessions.filter((session) =>
    coversSession(detail.dayPart, session.startTime),
  );
  if (affected.length === 0) return;

  await prisma.mCCover.createMany({
    data: affected.map((session) => ({
      leaveRequestId: detail.approvalRequest.id,
      classSessionId: session.id,
    })),
    skipDuplicates: true,
  });
}

async function excuseOverlappingSessions(applicationId: string) {
  const detail = await prisma.leaveRequestDetail.findUnique({
    where: { approvalRequestId: applicationId },
    include: { approvalRequest: true },
  });
  if (!detail) return;

  let studentId = detail.onBehalfOfStudentId;
  if (!studentId && detail.approvalRequest.requesterRole === Role.STUDENT) {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: detail.approvalRequest.requesterId },
      select: { id: true },
    });
    studentId = profile?.id ?? null;
  }

  if (!studentId) return;

  const allSessions = await prisma.classSession.findMany({
    where: {
      date: { gte: detail.dateFrom, lte: detail.dateTo },
      status: { not: "CANCELLED" },
      courseOffering: {
        enrolments: { some: { studentId, status: "ACTIVE" } },
      },
    },
    select: { id: true, startTime: true },
  });

  const sessions = allSessions.filter((session) =>
    coversSession(detail.dayPart, session.startTime),
  );

  if (sessions.length === 0) return;

  const humanMarked = await prisma.attendance.findMany({
    where: {
      studentId,
      classSessionId: { in: sessions.map((session) => session.id) },
      markedById: { not: null },
    },
    select: { classSessionId: true },
  });
  const locked = new Set(humanMarked.map((row) => row.classSessionId));

  const toWrite = sessions.filter((session) => !locked.has(session.id));

  if (toWrite.length === 0) return;

  await prisma.$transaction(async (tx) => {
    for (const session of toWrite) {
      await tx.attendance.upsert({
        where: {
          classSessionId_studentId: { classSessionId: session.id, studentId },
        },
        create: {
          classSessionId: session.id,
          studentId,
          status: "EXCUSED",
          note: "Auto-excused by approved MC.",
        },
        update: {
          status: "EXCUSED",
          note: "Auto-excused by approved MC.",
        },
      });
    }
  });
}

export async function withdrawMCApplication(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(
      Role.STUDENT,
      Role.TUTOR,
      Role.DRIVER,
      Role.PARENT,
    );
    const id = String(formData.get("id") ?? "");

    const application = await prisma.approvalRequest.findUnique({ where: { id } });
    if (!application) return fail("That MC application no longer exists.");
    if (application.requesterId !== user.id) throw new AuthorizationError();
    if (application.status !== RequestStatus.PENDING) {
      return fail("An application that has been reviewed cannot be withdrawn.");
    }

    await prisma.approvalRequest.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("MC application withdrawn.");
  });
}

export async function setLeaveEntitlement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const userId = String(formData.get("userId") ?? "");
    const leaveTypeId = String(formData.get("leaveTypeId") ?? "");
    const entitled = Number(formData.get("entitled"));

    if (!userId || !leaveTypeId) return fail("Pick a person and a leave type.");
    if (!Number.isFinite(entitled) || entitled < 0 || entitled > 365) {
      return fail("Enter a number of days between 0 and 365.", {
        entitled: "0 to 365.",
      });
    }

    const year = startOfToday().getUTCFullYear();
    const existing = await prisma.leaveBalance.findUnique({
      where: { userId_leaveTypeId_year: { userId, leaveTypeId, year } },
      select: { used: true },
    });

    if (existing && entitled < Number(existing.used)) {
      return fail(
        `${existing.used} days are already approved, so the entitlement cannot go below that.`,
        { entitled: `At least ${existing.used}.` },
      );
    }

    await prisma.leaveBalance.upsert({
      where: { userId_leaveTypeId_year: { userId, leaveTypeId, year } },
      create: { userId, leaveTypeId, year, entitled, used: 0 },
      update: { entitled },
    });

    revalidatePath("/", "layout");
    return ok("Entitlement updated.");
  });
}

export async function setLeaveEntitlements(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const userId = String(formData.get("userId") ?? "");
    const leaveTypeIds = [
      ...new Set(formData.getAll("leaveTypeId").map(String).filter(Boolean)),
    ];
    if (!userId || leaveTypeIds.length === 0) {
      return fail("Nothing to save.");
    }

    const year = startOfToday().getUTCFullYear();
    const existing = await prisma.leaveBalance.findMany({
      where: { userId, year, leaveTypeId: { in: leaveTypeIds } },
      select: { leaveTypeId: true, used: true },
    });
    const usedByType = new Map(
      existing.map((row) => [row.leaveTypeId, Number(row.used)]),
    );

    const entries: { leaveTypeId: string; entitled: number }[] = [];
    for (const leaveTypeId of leaveTypeIds) {
      const entitled = Number(formData.get(`entitled_${leaveTypeId}`));
      if (!Number.isFinite(entitled) || entitled < 0 || entitled > 365) {
        return fail("Enter a number of days between 0 and 365 for every leave type.");
      }
      const used = usedByType.get(leaveTypeId) ?? 0;
      if (entitled < used) {
        return fail(
          `${used} days are already approved for one of these leave types, so its entitlement cannot go below that.`,
        );
      }
      entries.push({ leaveTypeId, entitled });
    }

    await prisma.$transaction(async (tx) => {
      for (const entry of entries) {
        await tx.leaveBalance.upsert({
          where: {
            userId_leaveTypeId_year: {
              userId,
              leaveTypeId: entry.leaveTypeId,
              year,
            },
          },
          create: {
            userId,
            leaveTypeId: entry.leaveTypeId,
            year,
            entitled: entry.entitled,
            used: 0,
          },
          update: { entitled: entry.entitled },
        });
      }
    });

    revalidatePath("/", "layout");
    return ok("Entitlement updated.");
  });
}

export async function applyToCover(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);

    const coverId = String(formData.get("coverId") ?? "");
    const note = String(formData.get("note") ?? "").trim();
    if (!coverId) return fail("Pick a class to cover.");

    const tutor = await prisma.tutorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!tutor) return fail("No tutor profile on this account.");

    const cover = await prisma.mCCover.findUnique({
      where: { id: coverId },
      select: {
        coverTutorId: true,
        leaveRequest: { select: { requesterId: true } },
        classSession: {
          select: {
            date: true,
            startTime: true,
            endTime: true,
            courseOffering: { select: { tutorId: true } },
          },
        },
      },
    });
    if (!cover) return fail("That class is no longer listed.");

    if (cover.coverTutorId) {
      return fail("Somebody has already been assigned to that class.");
    }
    if (cover.leaveRequest.requesterId === user.id) {
      return fail("That is your own leave — you cannot cover it.");
    }

    const session = cover.classSession;
    const clash = await prisma.courseOffering.findFirst({
      where: {
        tutorId: tutor.id,
        deletedAt: null,
        dayOfWeek: session.date.getUTCDay(),
        startTime: { lt: session.endTime },
        endTime: { gt: session.startTime },
      },
      select: { id: true },
    });
    if (clash) {
      return fail(
        "You already teach a class at that time. Check your own timetable first.",
      );
    }

    const existing = await prisma.mcCoverBidDetail.findUnique({
      where: { coverId_tutorId: { coverId, tutorId: tutor.id } },
      select: { approvalRequestId: true },
    });
    if (existing) {
      await prisma.approvalRequest.update({
        where: { id: existing.approvalRequestId },
        data: { status: RequestStatus.PENDING, reason: note || "", reviewNote: null },
      });
      await prisma.mcCoverBidDetail.update({
        where: { approvalRequestId: existing.approvalRequestId },
        data: { note: note || null },
      });
    } else {
      await prisma.approvalRequest.create({
        data: {
          requestKind: ApprovalKind.MC_COVER_BID,
          requesterId: user.id,
          requesterRole: Role.TUTOR,
          reason: note || "",
          mcCoverBidDetails: {
            create: { coverId, tutorId: tutor.id, note: note || null },
          },
        },
      });
    }

    revalidatePath("/", "layout");
    return ok("Applied. An admin will confirm before the class.");
  });
}

export async function withdrawCoverRequest(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Pick an application.");

    const { count } = await prisma.approvalRequest.deleteMany({
      where: {
        id,
        status: RequestStatus.PENDING,
        requesterId: user.id,
      },
    });
    if (count === 0) {
      return fail("That application has already been decided.");
    }

    revalidatePath("/", "layout");
    return ok("Application withdrawn.");
  });
}

export async function reviewCoverRequest(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const id = String(formData.get("id") ?? "");
    const decision = String(formData.get("decision") ?? "");
    if (!id) return fail("Pick an application.");
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return fail("Choose approve or reject.");
    }

    const request = await prisma.mcCoverBidDetail.findUnique({
      where: { approvalRequestId: id },
      select: {
        coverId: true,
        tutorId: true,
        approvalRequest: { select: { status: true } },
        tutor: { select: { user: { select: { name: true } } } },
        cover: { select: { coverTutorId: true } },
      },
    });
    if (!request) return fail("That application no longer exists.");
    if (request.approvalRequest.status !== RequestStatus.PENDING) {
      return fail("That application has already been decided.");
    }

    if (decision === "REJECTED") {
      await prisma.approvalRequest.update({
        where: { id },
        data: {
          status: RequestStatus.REJECTED,
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewNote: String(formData.get("reviewNote") ?? "").trim() || null,
        },
      });
      await announceCoverDecision(id, request.tutorId, false);

      revalidatePath("/", "layout");
      return ok(`${request.tutor.user.name} was not assigned.`);
    }

    if (request.cover.coverTutorId) {
      return fail("Somebody is already covering that class.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.approvalRequest.update({
        where: { id },
        data: {
          status: RequestStatus.APPROVED,
          reviewedById: admin.id,
          reviewedAt: new Date(),
        },
      });
      await tx.mCCover.update({
        where: { id: request.coverId },
        data: {
          coverTutorId: request.tutorId,
          assignedById: admin.id,
          assignedAt: new Date(),
        },
      });
      await tx.approvalRequest.updateMany({
        where: {
          status: RequestStatus.PENDING,
          id: { not: id },
          mcCoverBidDetails: { some: { coverId: request.coverId } },
        },
        data: {
          status: RequestStatus.REJECTED,
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewNote: "Another tutor was assigned to this class.",
        },
      });
    });

    await announceCoverDecision(id, request.tutorId, true);
    await announceCoverAssignment(request.coverId, request.tutorId);

    revalidatePath("/", "layout");
    return ok(`${request.tutor.user.name} is covering that class.`);
  });
}
