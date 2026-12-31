"use server";

import { revalidatePath } from "next/cache";
import { AttachmentOwner, ConversationKind, MessageRefKind, Role, UserStatus } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction, AuthorizationError, isAdminRole } from "@/middleware/auth/guards";
import { ROLE_LABEL } from "@/components/layout/nav";
import { checkPostAttachment } from "@/lib/uploads";
import { attachFile, detachFile } from "@/services/files/attachments";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { readPings } from "@/services/pingForm";
import {
  clearConversationRead,
  conversationRoleFor,
  findOrCreateConversation,
  markConversationRead,
  messagePreview,
  toggleConversationMute,
} from "@/services/conversations";
import { messageFromOffice, newDirectMessage, requestPinged } from "@/services/notifications/alerts";
import { assertNotMuted } from "@/services/moderation/mutes";
import { moderateStudentText } from "@/services/moderation/profanity";
import { fail, ok, guarded, type ActionResult } from "./result";

const ANY_ROLE = [Role.PARENT, Role.TUTOR, Role.STUDENT, Role.ADMIN, Role.SYSTEM_ADMIN] as const;

export async function sendMessageToAdmin(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(...ANY_ROLE);

    let body = String(formData.get("body") ?? "");
    const files = formData.getAll("attachments").filter(
      (entry): entry is File => entry instanceof File && entry.size > 0,
    );
    if (files.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`);
    }
    const pings = await readPings(formData, user);
    if (!body.trim() && files.length === 0 && pings.length === 0) {
      return fail("Write something first.", { body: "Write something first." });
    }
    for (const file of files) {
      const problem = await checkPostAttachment(file);
      if (problem) return fail(problem);
    }

    let threadId: string;
    if (isAdminRole(user.role)) {
      const suppliedId = formData.get("threadId");
      if (!suppliedId) return fail("Pick a conversation first.");
      const conversation = await prisma.conversation.findUnique({
        where: { id: String(suppliedId) },
        select: { id: true, kind: true },
      });
      if (!conversation || conversation.kind !== ConversationKind.ADMIN_SUPPORT) throw new AuthorizationError();
      threadId = conversation.id;
    } else {
      const conversation = await findOrCreateConversation({
        kind: ConversationKind.ADMIN_SUPPORT,
        participants: [{ userId: user.id, role: conversationRoleFor(user.role) }],
        createdById: user.id,
      });
      threadId = conversation.id;
    }

    let moderationWarning: string | null = null;
    if (user.role === Role.STUDENT) {
      await assertNotMuted(user.id);
      const moderated = await moderateStudentText(user.id, body);
      body = moderated.body;
      moderationWarning = moderated.warning;
    }

    const sentAt = new Date();
    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: { conversationId: threadId, senderId: user.id, body, createdAt: sentAt },
      });
      await tx.conversation.update({
        where: { id: threadId },
        data: { lastMessageAt: sentAt },
      });
      return created;
    });

    if (pings.length > 0) {
      await prisma.messageReference.createMany({
        data: pings.map((ping) => ({
          messageId: message.id,
          refKind: MessageRefKind.APPROVAL_REQUEST,
          approvalRequestId: ping.pingId,
        })),
      });
    }

    for (const file of files) {
      await attachFile({
        ownerType: AttachmentOwner.MESSAGE,
        ownerId: message.id,
        kind: "messages",
        file,
        uploadedById: user.id,
      });
    }

    const preview = messagePreview(body, files.length > 0);

    if (isAdminRole(user.role)) {
      const recipients = await prisma.conversationParticipant.findMany({
        where: {
          conversationId: threadId,
          userId: { not: user.id },
          leftAt: null,
          mutedAt: null,
        },
        select: { userId: true },
      });
      await messageFromOffice(
        recipients.map((participant) => participant.userId),
        { preview, messageId: message.id, href: "/messages" },
      );
    } else {
      const admins = await prisma.user.findMany({
        where: { role: { in: [Role.ADMIN, Role.SYSTEM_ADMIN] }, status: "ACTIVE" },
        select: { id: true },
      });
      await newDirectMessage(
        admins.map((admin) => admin.id),
        { senderName: user.name, preview, messageId: message.id, href: "/admin/messages" },
      );
    }

    if (pings.length > 0) {
      await requestPinged({
        senderName: user.name,
        kindLabel: "request",
        href: "/admin/messages",
        messageId: message.id,
      });
    }

    revalidatePath("/", "layout");
    return ok(moderationWarning ? `Message sent. ${moderationWarning}` : "Message sent.");
  });
}

const MESSAGEABLE_ROLES = [Role.TUTOR, Role.PARENT, Role.STUDENT, Role.DRIVER] as const;

export interface MessageableUser {
  id: string;
  name: string;
  roleLabel: string;
  threadId: string | null;
}

export async function searchUsersToMessage(query: string): Promise<MessageableUser[]> {
  await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const users = await prisma.user.findMany({
    where: {
      role: { in: [...MESSAGEABLE_ROLES] },
      deletedAt: null,
      status: { not: UserStatus.PENDING },
      name: { contains: trimmed, mode: "insensitive" },
    },
    select: {
      id: true,
      name: true,
      role: true,
      conversationParticipants: {
        where: { conversation: { kind: ConversationKind.ADMIN_SUPPORT } },
        select: { conversationId: true },
        take: 1,
      },
    },
    orderBy: { name: "asc" },
    take: 8,
  });

  return users.map((user) => ({
    id: user.id,
    name: user.name,
    roleLabel: ROLE_LABEL[user.role],
    threadId: user.conversationParticipants[0]?.conversationId ?? null,
  }));
}

export async function startAdminConversation(
  targetUserId: string,
): Promise<{ ok: true; threadId: string } | { ok: false; error: string }> {
  try {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, role: true, deletedAt: true, status: true },
    });
    if (
      !target ||
      target.deletedAt ||
      target.status === UserStatus.PENDING ||
      !MESSAGEABLE_ROLES.includes(target.role as (typeof MESSAGEABLE_ROLES)[number])
    ) {
      return { ok: false, error: "That person can't be messaged." };
    }

    const conversation = await findOrCreateConversation({
      kind: ConversationKind.ADMIN_SUPPORT,
      participants: [{ userId: target.id, role: conversationRoleFor(target.role) }],
      createdById: admin.id,
    });
    revalidatePath("/", "layout");
    return { ok: true, threadId: conversation.id };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    console.error("startAdminConversation failed:", error);
    return { ok: false, error: "Could not start that conversation. Try again." };
  }
}

async function requireAdminThreadAccess(
  threadId: string,
  user: { id: string; role: Role },
): Promise<{ id: string }> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: threadId },
    select: { id: true, kind: true, conversationParticipants: { where: { userId: user.id }, select: { id: true } } },
  });
  if (!conversation || conversation.kind !== ConversationKind.ADMIN_SUPPORT) throw new AuthorizationError();
  if (isAdminRole(user.role)) return conversation;
  if (conversation.conversationParticipants.length === 0) throw new AuthorizationError();
  return conversation;
}

export async function markAdminThreadRead(threadId: string): Promise<void> {
  try {
    const user = await requireRoleForAction(...ANY_ROLE);
    await requireAdminThreadAccess(threadId, user);
    await markConversationRead(threadId, user.id, conversationRoleFor(user.role));
    revalidatePath("/", "layout");
  } catch (error) {
    console.error("markAdminThreadRead failed:", error);
  }
}

export async function markAdminThreadUnread(threadId: string): Promise<void> {
  try {
    const user = await requireRoleForAction(...ANY_ROLE);
    await requireAdminThreadAccess(threadId, user);
    await clearConversationRead(threadId, user.id);
    revalidatePath("/", "layout");
  } catch (error) {
    console.error("markAdminThreadUnread failed:", error);
  }
}

export async function toggleAdminThreadMute(threadId: string): Promise<void> {
  try {
    const user = await requireRoleForAction(...ANY_ROLE);
    await requireAdminThreadAccess(threadId, user);
    await toggleConversationMute(threadId, user.id, conversationRoleFor(user.role));
    revalidatePath("/", "layout");
  } catch (error) {
    console.error("toggleAdminThreadMute failed:", error);
  }
}

export async function editAdminMessage(messageId: string, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(...ANY_ROLE);
    const trimmed = String(formData.get("body") ?? "").trim();
    const removeIds = new Set(formData.getAll("removeAttachmentIds").map(String));
    const newFiles = formData.getAll("attachments").filter(
      (entry): entry is File => entry instanceof File && entry.size > 0,
    );

    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: { senderId: true, deletedAt: true },
    });
    if (!message || message.senderId !== user.id) throw new AuthorizationError();
    if (message.deletedAt) return fail("That message was deleted.");

    const existingAttachments = await prisma.attachment.findMany({
      where: { ownerType: AttachmentOwner.MESSAGE, ownerId: messageId, deletedAt: null },
      select: { id: true },
    });
    const remainingCount = existingAttachments.filter((a) => !removeIds.has(a.id)).length;
    if (!trimmed && remainingCount === 0 && newFiles.length === 0) {
      return fail("Write something first.");
    }
    if (remainingCount + newFiles.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`);
    }
    for (const file of newFiles) {
      const problem = await checkPostAttachment(file);
      if (problem) return fail(problem);
    }

    for (const id of removeIds) {
      await detachFile(id, {
        ownerType: AttachmentOwner.MESSAGE,
        ownerId: messageId,
      });
    }
    for (const file of newFiles) {
      await attachFile({
        ownerType: AttachmentOwner.MESSAGE,
        ownerId: messageId,
        kind: "messages",
        file,
        uploadedById: user.id,
      });
    }

    await prisma.message.update({
      where: { id: messageId },
      data: { body: trimmed, editedAt: new Date() },
    });

    revalidatePath("/", "layout");
    return ok("Message updated.");
  });
}

export async function deleteAdminMessage(messageId: string): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(...ANY_ROLE);

    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: { senderId: true },
    });
    if (!message || message.senderId !== user.id) throw new AuthorizationError();

    await prisma.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date(), deletedById: user.id },
    });

    revalidatePath("/", "layout");
    return ok("Message deleted.");
  });
}
