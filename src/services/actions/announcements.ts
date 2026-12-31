"use server";

import { revalidatePath } from "next/cache";
import { PinOwner, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { auth } from "@/middleware/auth/auth";
import {
  asAnnounceToneCode,
  asAudienceCode,
  audienceIdsForCodes,
  toneIdForCode,
  type AudienceCode,
} from "@/services/content/resolve";
import { urgentAnnouncement } from "@/services/notifications/alerts";
import { fail, guarded, ok, type ActionResult } from "./result";

const ROLE_BY_AUDIENCE: Record<AudienceCode, Role | null> = {
  ALL: null,
  STUDENT: Role.STUDENT,
  PARENT: Role.PARENT,
  TUTOR: Role.TUTOR,
  DRIVER: Role.DRIVER,
  ADMIN: Role.ADMIN,
  SYSTEM_ADMIN: Role.SYSTEM_ADMIN,
};

function rolesForAudiences(audiences: AudienceCode[]): Role[] | null {
  if (audiences.includes("ALL")) return null;
  return audiences
    .map((code) => ROLE_BY_AUDIENCE[code])
    .filter((role): role is Role => role !== null);
}

export async function postAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const title = String(formData.get("title") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    const tone = asAnnounceToneCode(String(formData.get("tone") ?? "INFO"));
    const expiresAt = String(formData.get("expiresAt") ?? "").trim();

    const audiences = [
      ...new Set(
        formData
          .getAll("audiences")
          .map(String)
          .map(asAudienceCode)
          .filter((code): code is AudienceCode => code !== null),
      ),
    ];

    const errors: Record<string, string> = {};
    if (title.length < 3) errors.title = "Give the notice a title.";
    if (body.length < 10) errors.body = "Say what has happened, in a sentence.";
    if (audiences.length === 0) errors.audiences = "Choose who should see it.";
    if (Object.keys(errors).length > 0) {
      return fail("Check the fields below.", errors);
    }

    const targeted = audiences.includes("ALL")
      ? (["ALL"] as AudienceCode[])
      : audiences;

    const [toneId, audienceIds] = await Promise.all([
      toneIdForCode(tone),
      audienceIdsForCodes(targeted),
    ]);

    const announcement = await prisma.announcement.create({
      data: {
        title,
        body,
        toneId,
        isPinned: formData.get("isPinned") === "on",
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59.000Z`) : null,
        postedById: admin.id,
        audiences: {
          create: audienceIds.map((audienceId) => ({ audienceId })),
        },
      },
      select: { id: true },
    });

    if (tone === "URGENT") {
      const roles = rolesForAudiences(targeted);
      const recipients = await prisma.user.findMany({
        where: { status: "ACTIVE", ...(roles ? { role: { in: roles } } : {}) },
        select: { id: true },
      });
      await urgentAnnouncement(
        recipients.map((recipient) => recipient.id),
        { title, body, announcementId: announcement.id },
      );
    }

    revalidatePath("/", "layout");
    return ok("Notice posted.");
  });
}

export async function retireAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Pick a notice.");

    await prisma.announcement.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    revalidatePath("/", "layout");
    return ok("Notice taken down.");
  });
}

async function markRead(userId: string, id: string): Promise<void> {
  await prisma.announcementRead.upsert({
    where: { announcementId_userId: { announcementId: id, userId } },
    create: { announcementId: id, userId, readAt: new Date() },
    update: { readAt: new Date() },
  });
}

export async function markAnnouncementRead(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return fail("Sign in first.");

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Pick a notice.");

    await markRead(userId, id);

    revalidatePath("/", "layout");
    return ok("Marked as read.");
  });
}

export async function markAnnouncementReadById(id: string): Promise<void> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return;

  await markRead(userId, id);
  revalidatePath("/", "layout");
}

async function setPin(userId: string, id: string, pinned: boolean): Promise<void> {
  const where = {
    ownerType_ownerId_userId: {
      ownerType: PinOwner.ANNOUNCEMENT,
      ownerId: id,
      userId,
    },
  };

  if (pinned) {
    await prisma.pin.upsert({
      where,
      create: { ownerType: PinOwner.ANNOUNCEMENT, ownerId: id, userId },
      update: {},
    });
  } else {
    await prisma.pin.deleteMany({
      where: { ownerType: PinOwner.ANNOUNCEMENT, ownerId: id, userId },
    });
  }
}

export async function setAnnouncementPin(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return fail("Sign in first.");

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Pick a notice.");
    const pinned = formData.get("pinned") === "true";

    await setPin(userId, id, pinned);

    revalidatePath("/", "layout");
    return ok(pinned ? "Pinned to the top." : "Unpinned.");
  });
}

export async function setAnnouncementPinById(id: string, pinned: boolean): Promise<void> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return;

  await setPin(userId, id, pinned);
  revalidatePath("/", "layout");
}
