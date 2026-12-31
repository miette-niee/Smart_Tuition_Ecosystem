"use server";

import { revalidatePath } from "next/cache";
import { MuteScope, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { fail, guarded, ok, type ActionResult } from "./result";

const DURATIONS = ["1h", "1d", "3d", "1w", "perma"] as const;
type Duration = (typeof DURATIONS)[number];

function isDuration(value: string): value is Duration {
  return (DURATIONS as readonly string[]).includes(value);
}

const DURATION_MS: Record<Exclude<Duration, "perma">, number> = {
  "1h": 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
  "3d": 3 * 24 * 60 * 60 * 1000,
  "1w": 7 * 24 * 60 * 60 * 1000,
};

function expiryFor(duration: Duration): Date | null {
  if (duration === "perma") return null;
  return new Date(Date.now() + DURATION_MS[duration]);
}

export async function muteStudentGlobally(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const studentUserId = String(formData.get("studentUserId") ?? "");
    const duration = String(formData.get("duration") ?? "");
    if (!isDuration(duration)) return fail("Pick a duration.");

    const student = await prisma.user.findUnique({
      where: { id: studentUserId },
      select: { id: true, role: true },
    });
    if (!student || student.role !== Role.STUDENT) return fail("That student no longer exists.");

    await prisma.studentMute.create({
      data: {
        studentId: studentUserId,
        mutedById: user.id,
        scope: MuteScope.GLOBAL,
        expiresAt: expiryFor(duration),
      },
    });

    revalidatePath("/", "layout");
    return ok("Student muted everywhere.");
  });
}

export async function muteStudentByTutor(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const studentUserId = String(formData.get("studentUserId") ?? "");
    const duration = String(formData.get("duration") ?? "");
    if (!isDuration(duration)) return fail("Pick a duration.");

    const tutorProfile = await prisma.tutorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!tutorProfile) return fail("Tutor profile not found.");

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: studentUserId },
      select: { id: true },
    });
    if (!studentProfile) return fail("That student no longer exists.");

    const teaches = await prisma.enrolment.findFirst({
      where: {
        studentId: studentProfile.id,
        status: "ACTIVE",
        courseOffering: { tutorId: tutorProfile.id },
      },
      select: { id: true },
    });
    if (!teaches) return fail("You don't teach this student.");

    await prisma.studentMute.create({
      data: {
        studentId: studentUserId,
        mutedById: user.id,
        scope: MuteScope.TUTOR,
        tutorId: user.id,
        expiresAt: expiryFor(duration),
      },
    });

    revalidatePath("/", "layout");
    return ok("Student muted for your classes.");
  });
}

export async function unmuteStudent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN, Role.TUTOR);
    const muteId = String(formData.get("muteId") ?? "");

    const mute = await prisma.studentMute.findUnique({ where: { id: muteId } });
    if (!mute) return fail("That mute no longer exists.");
    if (user.role === Role.TUTOR && mute.tutorId !== user.id) {
      return fail("You can only remove mutes you imposed.");
    }

    await prisma.studentMute.delete({ where: { id: muteId } });
    revalidatePath("/", "layout");
    return ok("Student can post again.");
  });
}
