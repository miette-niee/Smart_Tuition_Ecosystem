"use server";

import { revalidatePath } from "next/cache";
import { ConversationKind, MessageKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { fail, guarded, ok, type ActionResult } from "./result";

const GROUP_KINDS = [ConversationKind.CLASS_GROUP, ConversationKind.CUSTOM];

async function groupRunBy(conversationId: string, userId: string) {
  return prisma.conversation.findFirst({
    where: {
      id: conversationId,
      kind: { in: GROUP_KINDS },
      deletedAt: null,
      createdById: userId,
    },
    select: { id: true, postingLockedAt: true },
  });
}

async function announce(conversationId: string, senderId: string, body: string): Promise<void> {
  await prisma.message.create({
    data: { conversationId, senderId, kind: MessageKind.SYSTEM, body },
  });
}

export async function setStudentSilenced(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const conversationId = String(formData.get("conversationId") ?? "");
    const memberId = String(formData.get("memberId") ?? "");
    const silenced = String(formData.get("silenced") ?? "") === "true";

    const conversation = await groupRunBy(conversationId, user.id);
    if (!conversation) return fail("Only the tutor who runs this group can mute members.");
    if (memberId === user.id) return fail("You cannot mute yourself.");

    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId: memberId } },
      select: { id: true, leftAt: true, user: { select: { name: true } } },
    });
    if (!participant || participant.leftAt) return fail("They are not in this group.");

    await prisma.conversationParticipant.update({
      where: { id: participant.id },
      data: { silencedAt: silenced ? new Date() : null },
    });
    await announce(
      conversationId,
      user.id,
      `${participant.user.name} was ${silenced ? "muted" : "unmuted"}`,
    );

    revalidatePath("/", "layout");
    return ok(silenced ? `${participant.user.name} is muted.` : `${participant.user.name} can post again.`);
  });
}

export async function setGroupPostingLocked(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const conversationId = String(formData.get("conversationId") ?? "");
    const locked = String(formData.get("locked") ?? "") === "true";

    const conversation = await groupRunBy(conversationId, user.id);
    if (!conversation) return fail("Only the tutor who runs this group can mute everyone.");

    await prisma.conversation.update({
      where: { id: conversationId },
      data: { postingLockedAt: locked ? new Date() : null },
    });
    await announce(
      conversationId,
      user.id,
      locked ? "Only the tutor can post in this group now" : "Everyone can post in this group again",
    );

    revalidatePath("/", "layout");
    return ok(locked ? "Everyone else is muted." : "Everyone can post again.");
  });
}
