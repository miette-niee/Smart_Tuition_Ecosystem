"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertOwnsOffering,
  requireRoleForAction,
  requireStudentProfile,
} from "@/middleware/auth/guards";
import { DAY_NAMES, formatTimeRange } from "@/lib/format";
import {
  enrolledInClass,
  inviteAnswered,
  removedFromClass,
} from "@/services/notifications/alerts";
import { lockFreeSeats } from "@/services/enrolmentSeats";
import { syncClassGroupMembership } from "@/services/messaging/classGroups";
import { fail, guarded, ok, type ActionResult } from "./result";

async function checkCapacityAndClash(
  courseOfferingId: string,
  studentId: string,
) {
  const offering = await prisma.courseOffering.findUnique({
    where: { id: courseOfferingId },
    include: {
      subject: true,
      _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
    },
  });
  if (!offering) return fail("That class no longer exists.");

  if (offering._count.enrolments >= offering.capacity) {
    return fail(`${offering.subject.name} is full (${offering.capacity} places).`);
  }

  const clash = await prisma.enrolment.findFirst({
    where: {
      studentId,
      status: "ACTIVE",
      courseOfferingId: { not: courseOfferingId },
      courseOffering: {
        dayOfWeek: offering.dayOfWeek,
        startTime: { lt: offering.endTime },
        endTime: { gt: offering.startTime },
      },
    },
    include: { courseOffering: { include: { subject: true } } },
  });
  if (clash) {
    return fail(
      `That student is already booked into ${clash.courseOffering.subject.name} at the same time.`,
    );
  }

  return null;
}

interface EnrolmentWording {
  verb: "add" | "invite";
  past: "Added" | "Invited";
}

async function enrolSelectedStudents(
  formData: FormData,
  status: "ACTIVE" | "INVITED",
  wording: EnrolmentWording,
): Promise<ActionResult> {
  const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
  const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
  const studentIds = [
    ...new Set(formData.getAll("studentId").map(String).filter(Boolean)),
  ];
  if (studentIds.length === 0) {
    return fail(`Pick at least one student to ${wording.verb}.`);
  }
  await assertOwnsOffering(user, courseOfferingId);

  const offering = await prisma.courseOffering.findUnique({
    where: { id: courseOfferingId },
    select: {
      dayOfWeek: true,
      startTime: true,
      endTime: true,
    },
  });
  if (!offering) return fail("That class no longer exists.");

  const [enrolments, clashes] = await Promise.all([
    prisma.enrolment.findMany({
      where: { courseOfferingId, studentId: { in: studentIds } },
      select: { id: true, studentId: true, status: true },
      orderBy: { enrolledAt: "desc" },
    }),
    prisma.enrolment.findMany({
      where: {
        studentId: { in: studentIds },
        status: "ACTIVE",
        courseOfferingId: { not: courseOfferingId },
        courseOffering: {
          dayOfWeek: offering.dayOfWeek,
          startTime: { lt: offering.endTime },
          endTime: { gt: offering.startTime },
        },
      },
      select: { studentId: true },
    }),
  ]);

  const latest = new Map<string, (typeof enrolments)[number]>();
  for (const enrolment of enrolments) {
    if (!latest.has(enrolment.studentId)) latest.set(enrolment.studentId, enrolment);
  }
  const clashing = new Set(clashes.map((clash) => clash.studentId));

  const candidates = studentIds.filter(
    (studentId) =>
      !clashing.has(studentId) && !(status === "INVITED" && latest.get(studentId)?.status === "ACTIVE"),
  );
  const nobodyLeft = fail(
    `Nobody could be ${wording.past.toLowerCase()} — check capacity and timetable clashes.`,
  );
  if (candidates.length === 0) return nobodyLeft;

  const data =
    status === "ACTIVE"
      ? { status, enrolledAt: new Date() }
      : { status };

  const changed = await prisma.$transaction(async (tx) => {
    let freeSeats = await lockFreeSeats(tx, courseOfferingId);
    const toUpdate: string[] = [];
    const toCreate: string[] = [];

    for (const studentId of candidates) {
      if (freeSeats <= 0) break;
      const existing = latest.get(studentId);
      if (status === "ACTIVE" && existing?.status !== "ACTIVE") freeSeats -= 1;

      if (existing) toUpdate.push(existing.id);
      else toCreate.push(studentId);
    }

    if (toUpdate.length + toCreate.length > 0) {
      await tx.enrolment.updateMany({ where: { id: { in: toUpdate } }, data });
      await tx.enrolment.createMany({
        data: toCreate.map((studentId) => ({ studentId, courseOfferingId, status })),
      });
    }
    return toUpdate.length + toCreate.length;
  });
  if (changed === 0) return nobodyLeft;

  if (status === "ACTIVE") await syncClassGroupMembership(courseOfferingId);

  revalidatePath("/", "layout");
  return ok(`${wording.past} ${changed} student${changed === 1 ? "" : "s"}.`);
}

export async function addStudentToClass(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(() =>
    enrolSelectedStudents(formData, "ACTIVE", { verb: "add", past: "Added" }),
  );
}

export async function inviteStudentsToClass(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(() =>
    enrolSelectedStudents(formData, "INVITED", { verb: "invite", past: "Invited" }),
  );
}

export async function cancelClassInvite(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const studentId = String(formData.get("studentId") ?? "");
    await assertOwnsOffering(user, courseOfferingId);

    await prisma.enrolment.deleteMany({
      where: { studentId, courseOfferingId, status: "INVITED" },
    });

    revalidatePath("/", "layout");
    return ok("Invite withdrawn.");
  });
}

async function offeringParties(courseOfferingId: string) {
  return prisma.courseOffering.findUnique({
    where: { id: courseOfferingId },
    select: {
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      subject: { select: { name: true } },
      tutor: { select: { userId: true } },
    },
  });
}

async function announceInviteAnswer(
  courseOfferingId: string,
  studentName: string,
  accepted: boolean,
  enrolmentId: string,
): Promise<void> {
  try {
    const offering = await offeringParties(courseOfferingId);
    if (!offering) return;
    const admins = await prisma.user.findMany({
      where: { role: { in: [Role.ADMIN, Role.SYSTEM_ADMIN] }, status: "ACTIVE" },
      select: { id: true },
    });
    await inviteAnswered(
      [offering.tutor.userId, ...admins.map((admin) => admin.id)],
      { studentName, subject: offering.subject.name, accepted, enrolmentId },
    );
  } catch (error) {
    console.error("Could not send the announceInviteAnswer notification:", error);
  }
}

export async function removeStudentFromClass(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const studentId = String(formData.get("studentId") ?? "");
    await assertOwnsOffering(user, courseOfferingId);

    const enrolment = await prisma.enrolment.findFirst({
      where: { studentId, courseOfferingId, status: "ACTIVE" },
      select: { id: true, courseOffering: { select: { subject: { select: { name: true } } } } },
    });

    await prisma.enrolment.updateMany({
      where: { studentId, courseOfferingId, status: "ACTIVE" },
      data: { status: "DROPPED", droppedAt: new Date(), dropReason: "Removed by tutor." },
    });

    await syncClassGroupMembership(courseOfferingId);
    if (enrolment) {
      await removedFromClass(studentId, {
        subject: enrolment.courseOffering.subject.name,
        enrolmentId: enrolment.id,
      });
    }

    revalidatePath("/", "layout");
    return ok("Removed from the class.");
  });
}

export async function setShowClassmatesToStudents(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const show = formData.get("show") === "true";
    await assertOwnsOffering(user, courseOfferingId);

    await prisma.courseOffering.update({
      where: { id: courseOfferingId },
      data: { showClassmatesToStudents: show },
    });

    revalidatePath("/", "layout");
    return ok(show ? "Students can now see the Classmates list." : "Hidden from students.");
  });
}

export async function setArchivedVisibleToStudents(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const show = formData.get("show") === "true";
    await assertOwnsOffering(user, courseOfferingId);

    await prisma.courseOffering.update({
      where: { id: courseOfferingId },
      data: { archivedVisibleToStudents: show },
    });

    revalidatePath("/", "layout");
    return ok(show ? "Students can now see this class once archived." : "Hidden from students once archived.");
  });
}

export async function updateExamSubmissionSettings(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const enabled = formData.get("enabled") === "true";
    const title = String(formData.get("title") ?? "").trim();
    if (!title) return fail("Give the form a title.");
    await assertOwnsOffering(user, courseOfferingId);

    await prisma.courseOffering.update({
      where: { id: courseOfferingId },
      data: { examSubmissionEnabled: enabled, examSubmissionTitle: title },
    });

    revalidatePath("/", "layout");
    return ok("Settings saved.");
  });
}

export async function acceptClassInvite(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const studentId = (await requireStudentProfile(user.id)).id;
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");

    const invite = await prisma.enrolment.findFirst({
      where: { studentId, courseOfferingId },
      include: { courseOffering: { include: { subject: true } } },
      orderBy: { enrolledAt: "desc" },
    });
    if (!invite || invite.status !== "INVITED") {
      return fail("That invitation is no longer available.");
    }

    const denied = await checkCapacityAndClash(courseOfferingId, studentId);
    if (denied) return denied;

    const offering = invite.courseOffering;
    const joined = await prisma.$transaction(async (tx) => {
      if ((await lockFreeSeats(tx, courseOfferingId)) <= 0) return false;
      await tx.enrolment.update({
        where: { id: invite.id },
        data: { status: "ACTIVE", enrolledAt: new Date() },
      });
      return true;
    });
    if (!joined) return fail(`${offering.subject.name} is full (${offering.capacity} places).`);

    await syncClassGroupMembership(courseOfferingId);
    await enrolledInClass(studentId, {
      subject: offering.subject.name,
      when: `${DAY_NAMES[offering.dayOfWeek]} ${formatTimeRange(offering.startTime, offering.endTime)}`,
      enrolmentId: invite.id,
    });
    await announceInviteAnswer(courseOfferingId, user.name, true, invite.id);

    revalidatePath("/", "layout");
    return ok(`Joined ${invite.courseOffering.subject.name}.`);
  });
}

export async function declineClassInvite(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const studentId = (await requireStudentProfile(user.id)).id;
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");

    const invite = await prisma.enrolment.findFirst({
      where: { studentId, courseOfferingId, status: "INVITED" },
      select: { id: true },
    });

    await prisma.enrolment.deleteMany({
      where: { studentId, courseOfferingId, status: "INVITED" },
    });

    if (invite) {
      await announceInviteAnswer(courseOfferingId, user.name, false, invite.id);
    }

    revalidatePath("/", "layout");
    return ok("Invitation declined.");
  });
}
