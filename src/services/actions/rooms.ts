"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { roomSchema } from "@/models/validation/schemas";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

export async function saveRoom(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const parsed = roomSchema.safeParse({
      id: formData.get("id") || undefined,
      name: formData.get("name"),
      capacity: formData.get("capacity"),
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }
    const { id, name, capacity } = parsed.data;

    const duplicate = await prisma.room.findFirst({
      where: { name, id: id ? { not: id } : undefined },
    });
    if (duplicate) return fail("A room with that name already exists.");

    if (id) {
      const existing = await prisma.room.findUnique({ where: { id } });
      if (!existing) return fail("That room no longer exists.");
      await prisma.room.update({ where: { id }, data: { name, capacity } });
    } else {
      await prisma.room.create({ data: { name, capacity } });
    }

    revalidatePath("/", "layout");
    return ok(id ? "Room updated." : "Room added.");
  });
}

export async function deleteRoom(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const id = String(formData.get("id") ?? "");
    const room = await prisma.room.findUnique({ where: { id } });
    if (!room) return fail("That room no longer exists.");

    const inUse = await prisma.courseOffering.count({
      where: { roomId: room.id, deletedAt: null },
    });
    if (inUse > 0) {
      return fail(
        `${inUse} class${inUse === 1 ? " is" : "es are"} still using this room. Move them first.`,
      );
    }

    await prisma.room.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("Room removed.");
  });
}
