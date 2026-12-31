"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { checkOnSite } from "@/lib/settings";
import { startOfToday } from "@/services/queries/common";
import { fail, guarded, ok, type ActionResult } from "./result";

function parseCoords(formData: FormData): { lat: number; lng: number } | null {
  const lat = Number(formData.get("lat"));
  const lng = Number(formData.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export async function staffClockIn(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.TUTOR, Role.DRIVER, Role.SYSTEM_ADMIN);
    const coords = parseCoords(formData);
    if (!coords) return fail("Could not read your location. Try again.");

    const onSiteError = await checkOnSite(coords);
    if (onSiteError) return fail(onSiteError);

    const today = startOfToday();
    const existing = await prisma.staffAttendance.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
    });
    if (existing?.clockInAt) return fail("You're already clocked in today.");

    await prisma.staffAttendance.upsert({
      where: { userId_date: { userId: user.id, date: today } },
      create: { userId: user.id, date: today, clockInAt: new Date() },
      update: { clockInAt: new Date() },
    });

    revalidatePath("/", "layout");
    return ok("Clocked in.");
  });
}

export async function staffClockOut(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.TUTOR, Role.DRIVER, Role.SYSTEM_ADMIN);
    const coords = parseCoords(formData);
    if (!coords) return fail("Could not read your location. Try again.");

    const onSiteError = await checkOnSite(coords);
    if (onSiteError) return fail(onSiteError);

    const today = startOfToday();
    const existing = await prisma.staffAttendance.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
    });
    if (!existing?.clockInAt) return fail("You haven't clocked in today.");
    if (existing.clockOutAt) return fail("You're already clocked out today.");

    await prisma.staffAttendance.update({
      where: { userId_date: { userId: user.id, date: today } },
      data: { clockOutAt: new Date() },
    });

    revalidatePath("/", "layout");
    return ok("Clocked out.");
  });
}
