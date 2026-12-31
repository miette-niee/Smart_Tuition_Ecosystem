"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/models/db/prisma";
import { getSessionUser } from "@/middleware/auth/guards";

export async function markNotificationsRead(): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: now },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { notificationsSeenAt: now },
    });
  });

  revalidatePath("/", "layout");
}
