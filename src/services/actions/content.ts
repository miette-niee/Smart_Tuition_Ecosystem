"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { SLOT_BY_KEY } from "@/services/content/registry";
import { asToneCode, pageIdForKey, toneIdForCode } from "@/services/content/resolve";
import { fail, guarded, ok, type ActionResult } from "./result";

export async function savePageContent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const key = String(formData.get("key") ?? "");
    const slot = SLOT_BY_KEY.get(key);
    if (!slot) return fail("That is not an editable part of the app.");

    const title = String(formData.get("title") ?? "").trim();
    const subtitle = String(formData.get("subtitle") ?? "").trim();

    if (title.length > 120) {
      return fail("Check the fields below.", {
        title: "Keep the heading under 120 characters.",
      });
    }
    if (subtitle.length > 300) {
      return fail("Check the fields below.", {
        subtitle: "Keep the sublabel under 300 characters.",
      });
    }

    await prisma.page.upsert({
      where: { key },
      create: { key, title, subtitle, updatedById: admin.id },
      update: { title, subtitle, updatedById: admin.id },
    });

    revalidatePath("/", "layout");
    return ok(
      title || subtitle
        ? "Saved. The wording is live now."
        : "Cleared — the built-in wording is showing again.",
    );
  });
}

export async function saveContentBlock(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const id = String(formData.get("id") ?? "");
    const pageKey = String(formData.get("pageKey") ?? "");
    const slot = SLOT_BY_KEY.get(pageKey);
    if (!slot?.acceptsBlocks) {
      return fail("Extra boxes cannot be added to that part of the app.");
    }

    const heading = String(formData.get("heading") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    const tone = asToneCode(String(formData.get("tone") ?? "INFO"));

    if (!heading && !body) {
      return fail("Give the box a heading, some text, or both.", {
        heading: "One of these is needed.",
      });
    }
    if (heading.length > 120) {
      return fail("Check the fields below.", {
        heading: "Keep the heading under 120 characters.",
      });
    }
    if (body.length > 2000) {
      return fail("Check the fields below.", {
        body: "Keep the text under 2000 characters.",
      });
    }

    if (id) {
      const existing = await prisma.pageBlock.findUnique({ where: { id } });
      if (!existing) return fail("That box no longer exists.");

      await prisma.pageBlock.update({
        where: { id },
        data: {
          heading: heading || null,
          body: body || null,
          toneId: await toneIdForCode(tone),
        },
      });
      revalidatePath("/", "layout");
      return ok("Box updated.");
    }

    const pageId = await pageIdForKey(pageKey);
    const last = await prisma.pageBlock.findFirst({
      where: { pageId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    await prisma.pageBlock.create({
      data: {
        pageId,
        heading: heading || null,
        body: body || null,
        toneId: await toneIdForCode(tone),
        sortOrder: (last?.sortOrder ?? 0) + 1,
        createdById: admin.id,
      },
    });

    revalidatePath("/", "layout");
    return ok("Box added.");
  });
}

export async function deleteContentBlock(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);
    const id = String(formData.get("id") ?? "");

    const existing = await prisma.pageBlock.findUnique({ where: { id } });
    if (!existing) return fail("That box no longer exists.");

    await prisma.pageBlock.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("Box removed.");
  });
}

export async function toggleContentBlock(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);
    const id = String(formData.get("id") ?? "");

    const existing = await prisma.pageBlock.findUnique({ where: { id } });
    if (!existing) return fail("That box no longer exists.");

    await prisma.pageBlock.update({
      where: { id },
      data: { isPublished: !existing.isPublished },
    });

    revalidatePath("/", "layout");
    return ok(existing.isPublished ? "Box hidden." : "Box is visible again.");
  });
}

export async function moveContentBlock(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);
    const id = String(formData.get("id") ?? "");
    const direction = String(formData.get("direction") ?? "");
    if (direction !== "up" && direction !== "down") {
      return fail("Unknown direction.");
    }

    const block = await prisma.pageBlock.findUnique({ where: { id } });
    if (!block) return fail("That box no longer exists.");

    const neighbour = await prisma.pageBlock.findFirst({
      where: {
        pageId: block.pageId,
        sortOrder:
          direction === "up"
            ? { lt: block.sortOrder }
            : { gt: block.sortOrder },
      },
      orderBy: { sortOrder: direction === "up" ? "desc" : "asc" },
    });
    if (!neighbour) return ok("Already at the end.");

    await prisma.$transaction(async (tx) => {
      await tx.pageBlock.update({
        where: { id: block.id },
        data: { sortOrder: neighbour.sortOrder },
      });
      await tx.pageBlock.update({
        where: { id: neighbour.id },
        data: { sortOrder: block.sortOrder },
      });
    });

    revalidatePath("/", "layout");
    return ok("Order updated.");
  });
}
