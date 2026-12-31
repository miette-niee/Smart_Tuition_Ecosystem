"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertOwnsOffering,
  isAdminRole,
  requireRoleForAction,
  requireTutorProfile,
} from "@/middleware/auth/guards";
import { courseOfferingSchema } from "@/models/validation/schemas";
import { timeToMinutes } from "@/lib/format";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

async function findConflict(
  tutorId: string,
  dayOfWeek: number,
  startTime: number,
  endTime: number,
  excludeOfferingId?: string,
) {
  return prisma.courseOffering.findFirst({
    where: {
      tutorId,
      dayOfWeek,
      archivedAt: null,
      deletedAt: null,
      id: excludeOfferingId ? { not: excludeOfferingId } : undefined,
      startTime: { lt: endTime },
      endTime: { gt: startTime },
    },
    include: { subject: { include: { gradeLevel: true } } },
  });
}

export async function saveCourseOffering(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = courseOfferingSchema.safeParse({
      id: formData.get("id") || undefined,
      name: formData.get("name") || undefined,
      subjectId: formData.get("subjectId"),
      dayOfWeek: formData.get("dayOfWeek"),
      startTime: formData.get("startTime"),
      endTime: formData.get("endTime"),
      capacity: formData.get("capacity"),
      room: formData.get("room") ?? "",
      feePerTerm: formData.get("feePerTerm"),
    });

    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const data = parsed.data;
    const startTime = timeToMinutes(data.startTime);
    const endTime = timeToMinutes(data.endTime);

    let tutorId: string;
    let existingAllowSelfCheckIn = false;
    let subjectChanged = true;
    if (data.id) {
      await assertOwnsOffering(user, data.id);
      const existing = await prisma.courseOffering.findUnique({
        where: { id: data.id },
        select: { tutorId: true, allowSelfCheckIn: true, subjectId: true },
      });
      if (!existing) return fail("That class no longer exists.");
      tutorId = existing.tutorId;
      existingAllowSelfCheckIn = existing.allowSelfCheckIn;
      subjectChanged = existing.subjectId !== data.subjectId;
    } else {
      if (isAdminRole(user.role)) {
        const requested = String(formData.get("tutorId") ?? "");
        if (!requested) return fail("Choose which tutor teaches this class.");
        tutorId = requested;
      } else {
        tutorId = (await requireTutorProfile(user.id)).id;
      }
    }

    if (user.role === Role.TUTOR && subjectChanged) {
      const approved = await prisma.tutorSubject.findUnique({
        where: { tutorId_subjectId: { tutorId, subjectId: data.subjectId } },
      });
      if (!approved) {
        return fail("You are not approved to teach that subject yet.");
      }
    }

    const conflict = await findConflict(
      tutorId,
      data.dayOfWeek,
      startTime,
      endTime,
      data.id,
    );
    if (conflict) {
      return fail(
        `That slot clashes with ${conflict.subject.name} (${conflict.subject.gradeLevel.label}), which is already scheduled at the same time. Pick a different day or time.`,
      );
    }

    let roomId: string | null = null;
    if (data.room) {
      const room = await prisma.room.findFirst({
        where: { name: data.room },
        select: { id: true },
      });
      if (!room) return fail("That room no longer exists. Pick another.");
      roomId = room.id;
    }

    if (roomId) {
      const roomClash = await prisma.courseOffering.findFirst({
        where: {
          roomId,
          dayOfWeek: data.dayOfWeek,
          archivedAt: null,
          id: data.id ? { not: data.id } : undefined,
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
        include: {
          subject: { select: { name: true } },
          tutor: { select: { user: { select: { name: true } } } },
        },
      });
      if (roomClash) {
        return fail(
          `${data.room} is already booked for ${roomClash.subject.name} (${roomClash.tutor.user.name}) at that time. Pick a different room or time.`,
        );
      }
    }

    const payload = {
      name: data.name?.trim() || null,
      subjectId: data.subjectId,
      tutorId,
      dayOfWeek: data.dayOfWeek,
      startTime,
      endTime,
      capacity: data.capacity,
      roomId,
      feePerTerm: data.feePerTerm,
      allowSelfCheckIn: existingAllowSelfCheckIn,
    };

    if (data.id) {
      await prisma.courseOffering.update({ where: { id: data.id }, data: payload });
    } else {
      await prisma.courseOffering.create({
        data: { ...payload, examSubmissionTitle: "Examination Result Submission" },
      });
    }

    revalidatePath("/", "layout");
    return ok(data.id ? "Class updated." : "Class created.");
  });
}

export async function deleteCourseOffering(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    await assertOwnsOffering(user, id);

    const enrolled = await prisma.enrolment.count({
      where: { courseOfferingId: id, status: "ACTIVE" },
    });
    if (enrolled > 0) {
      return fail(
        `${enrolled} student${enrolled === 1 ? " is" : "s are"} still enrolled. Drop them first, or ask an admin to move them.`,
      );
    }

    await prisma.courseOffering.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("Class removed.");
  });
}

export async function archiveCourseOffering(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    await assertOwnsOffering(user, id);

    await prisma.courseOffering.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
    revalidatePath("/", "layout");
    return ok("Class archived.");
  });
}

export async function unarchiveCourseOffering(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "");
    await assertOwnsOffering(user, id);

    const offering = await prisma.courseOffering.findUnique({
      where: { id },
      select: { tutorId: true, dayOfWeek: true, startTime: true, endTime: true },
    });
    if (!offering) return fail("That class no longer exists.");

    const conflict = await findConflict(
      offering.tutorId,
      offering.dayOfWeek,
      offering.startTime,
      offering.endTime,
      id,
    );
    if (conflict) {
      return fail(
        `That slot is taken by ${conflict.subject.name} (${conflict.subject.gradeLevel.label}) now. Archive or move that class first.`,
      );
    }

    await prisma.courseOffering.update({
      where: { id },
      data: { archivedAt: null },
    });
    revalidatePath("/", "layout");
    return ok("Class restored.");
  });
}

export async function reorderTutorClasses(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const tutor = await requireTutorProfile(user.id);
    const ids = formData.getAll("id").map(String);

    const owned = await prisma.courseOffering.findMany({
      where: { tutorId: tutor.id, archivedAt: null },
      select: { id: true },
    });
    const ownedIds = new Set(owned.map((o) => o.id));
    if (ids.length !== ownedIds.size || ids.some((id) => !ownedIds.has(id))) {
      return fail("That order is out of date — refresh and try again.");
    }

    await prisma.$transaction(async (tx) => {
      for (const [index, id] of ids.entries()) {
        await tx.courseOffering.update({ where: { id }, data: { position: index } });
      }
    });
    revalidatePath("/", "layout");
    return ok("Order saved.");
  });
}

export async function generateSessionsForWeek(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.TUTOR, Role.SYSTEM_ADMIN);
    const weeks = Number(formData.get("weeks") ?? 4);

    const offerings = await prisma.courseOffering.findMany();
    const today = new Date();
    const startOfWeek = new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate() - today.getUTCDay(),
      ),
    );

    let created = 0;
    for (const offering of offerings) {
      for (let week = 0; week < weeks; week++) {
        const date = new Date(startOfWeek);
        date.setUTCDate(date.getUTCDate() + offering.dayOfWeek + week * 7);

        const existing = await prisma.classSession.findFirst({
          where: { courseOfferingId: offering.id, date },
        });
        if (existing) continue;

        await prisma.classSession.create({
          data: {
            courseOfferingId: offering.id,
            date,
            startTime: offering.startTime,
            endTime: offering.endTime,
          },
        });
        created++;
      }
    }

    revalidatePath("/", "layout");
    return ok(
      created === 0
        ? "All sessions for that window already exist."
        : `Created ${created} class session${created === 1 ? "" : "s"}.`,
    );
  });
}
