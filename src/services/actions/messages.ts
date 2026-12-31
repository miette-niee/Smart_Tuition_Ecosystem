"use server";

import { revalidatePath } from "next/cache";
import {
  ConversationKind,
  ConversationRole,
  MessageRefKind,
  PinOwner,
  Role,
  AttachmentOwner,
} from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertCanAccessStudent,
  requireRoleForAction,
  AuthorizationError,
  type SessionUser,
} from "@/middleware/auth/guards";
import { messageSchema } from "@/models/validation/schemas";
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
import { newDirectMessage, requestPinged } from "@/services/notifications/alerts";
import { assertNotMuted } from "@/services/moderation/mutes";
import { moderateStudentText } from "@/services/moderation/profanity";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

async function announceMessage(v: {
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  hasAttachment: boolean;
  messageId: string;
  href: string;
}): Promise<void> {
  try {
    const participants = await prisma.conversationParticipant.findMany({
      where: {
        conversationId: v.conversationId,
        userId: { not: v.senderId },
        leftAt: null,
        mutedAt: null,
      },
      select: { userId: true },
    });
    await newDirectMessage(
      participants.map((participant) => participant.userId),
      {
        senderName: v.senderName,
        preview: messagePreview(v.body, v.hasAttachment),
        messageId: v.messageId,
        href: v.href,
      },
    );
  } catch (error) {
    console.error("Could not send the announceMessage notification:", error);
  }
}

export async function sendMessage(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.PARENT, Role.TUTOR, Role.STUDENT);

    const parsed = messageSchema.safeParse({
      threadId: formData.get("threadId") || undefined,
      studentId: formData.get("studentId"),
      tutorId: formData.get("tutorId"),
      body: formData.get("body") ?? "",
    });
    if (!parsed.success) {
      return fail(
        "Check the message.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const files = formData.getAll("attachments").filter(
      (entry): entry is File => entry instanceof File && entry.size > 0,
    );
    if (files.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`);
    }
    const pings = await readPings(formData, user);
    if (!parsed.data.body.trim() && files.length === 0 && pings.length === 0) {
      return fail("Write something first.", { body: "Write something first." });
    }
    for (const file of files) {
      const problem = await checkPostAttachment(file);
      if (problem) return fail(problem);
    }

    await assertCanAccessStudent(user, parsed.data.studentId);

    let threadId = parsed.data.threadId;

    if (!threadId) {
      if (user.role !== Role.PARENT && user.role !== Role.STUDENT) {
        return fail("Only a parent or student can start a new thread.");
      }

      const teaches = await prisma.enrolment.findFirst({
        where: {
          studentId: parsed.data.studentId,
          status: "ACTIVE",
          courseOffering: { tutorId: parsed.data.tutorId },
        },
        select: { id: true },
      });
      if (!teaches) {
        return fail(
          "That tutor does not teach your child. Pick one of their own tutors.",
        );
      }

      const parentUserId =
        user.role === Role.PARENT
          ? user.id
          : (
              await prisma.parentStudentLink.findFirst({
                where: { studentId: parsed.data.studentId },
                select: { parent: { select: { userId: true } } },
                orderBy: { createdAt: "asc" },
              })
            )?.parent.userId;
      if (!parentUserId) {
        if (user.role === Role.STUDENT) {
          return fail("No parent is linked to your account yet — ask the center to link one first.");
        }
        throw new AuthorizationError();
      }
      const tutor = await prisma.tutorProfile.findUnique({
        where: { id: parsed.data.tutorId },
        select: { userId: true },
      });
      if (!tutor) throw new AuthorizationError();

      const conversation = await findOrCreateConversation({
        kind: ConversationKind.PARENT_TUTOR,
        participants: [
          { userId: parentUserId, role: ConversationRole.PARENT },
          { userId: tutor.userId, role: ConversationRole.TUTOR },
        ],
        studentContextId: parsed.data.studentId,
        createdById: user.id,
      });
      threadId = conversation.id;
    } else {
      await requireThreadAccess(threadId, user);
    }

    let body = parsed.data.body;
    let moderationWarning: string | null = null;
    if (user.role === Role.STUDENT) {
      const tutorParticipant = await prisma.conversationParticipant.findFirst({
        where: { conversationId: threadId, participantRole: ConversationRole.TUTOR },
        select: { userId: true },
      });
      await assertNotMuted(user.id, tutorParticipant?.userId);

      const moderated = await moderateStudentText(user.id, body);
      body = moderated.body;
      moderationWarning = moderated.warning;
    }

    const sentAt = new Date();
    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId: threadId,
          senderId: user.id,
          body,
          createdAt: sentAt,
        },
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

    await announceMessage({
      conversationId: threadId,
      senderId: user.id,
      senderName: user.name,
      body,
      hasAttachment: files.length > 0,
      messageId: message.id,
      href: "/messages",
    });
    if (pings.length > 0) {
      await requestPinged({
        senderName: user.name,
        kindLabel: "request",
        href: "/messages",
        messageId: message.id,
      });
    }

    revalidatePath("/", "layout");
    return ok(moderationWarning ? `Message sent. ${moderationWarning}` : "Message sent.");
  });
}

export async function markThreadRead(threadId: string): Promise<void> {
  try {
    const user = await requireRoleForAction(Role.PARENT, Role.TUTOR, Role.STUDENT);
    await requireThreadAccess(threadId, user);
    await markConversationRead(threadId, user.id, conversationRoleFor(user.role));
    revalidatePath("/", "layout");
  } catch (error) {
    console.error("markThreadRead failed:", error);
  }
}

export async function markThreadUnread(threadId: string): Promise<void> {
  try {
    const user = await requireRoleForAction(Role.PARENT, Role.TUTOR, Role.STUDENT);
    await requireThreadAccess(threadId, user);
    await clearConversationRead(threadId, user.id);
    revalidatePath("/", "layout");
  } catch (error) {
    console.error("markThreadUnread failed:", error);
  }
}

export async function toggleThreadMute(threadId: string): Promise<void> {
  try {
    const user = await requireRoleForAction(Role.TUTOR);
    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: threadId, userId: user.id } },
      select: { id: true },
    });
    if (!participant) throw new AuthorizationError();

    await toggleConversationMute(threadId, user.id, ConversationRole.TUTOR);
    revalidatePath("/", "layout");
  } catch (error) {
    console.error("toggleThreadMute failed:", error);
  }
}

export async function editMessage(messageId: string, formData: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.PARENT, Role.TUTOR, Role.STUDENT);
    const trimmed = String(formData.get("body") ?? "").trim();
    const removeIds = new Set(formData.getAll("removeAttachmentIds").map(String));
    const newFiles = formData.getAll("attachments").filter(
      (entry): entry is File => entry instanceof File && entry.size > 0,
    );

    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: { senderId: true, deletedAt: true, conversationId: true },
    });
    if (!message || message.senderId !== user.id) throw new AuthorizationError();
    if (message.deletedAt) return fail("That message was deleted.");
    await requireNotMuted(message.conversationId, user.id);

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

export async function deleteMessage(messageId: string): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.PARENT, Role.TUTOR, Role.STUDENT);

    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: { senderId: true, conversationId: true },
    });
    if (!message || message.senderId !== user.id) throw new AuthorizationError();
    await requireNotMuted(message.conversationId, user.id);

    await prisma.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date(), deletedById: user.id },
    });

    revalidatePath("/", "layout");
    return ok("Message deleted.");
  });
}

export async function togglePinMessage(messageId: string): Promise<void> {
  try {
    const user = await requireRoleForAction(Role.PARENT, Role.TUTOR, Role.STUDENT);

    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: { deletedAt: true, conversationId: true },
    });
    if (!message || message.deletedAt) throw new AuthorizationError();
    await requireThreadAccess(message.conversationId, user);

    const existing = await prisma.pin.findFirst({
      where: { ownerType: PinOwner.MESSAGE, ownerId: messageId, userId: user.id },
      select: { id: true },
    });
    if (existing) {
      await prisma.pin.delete({ where: { id: existing.id } });
    } else {
      await prisma.pin.create({ data: { ownerType: PinOwner.MESSAGE, ownerId: messageId, userId: user.id } });
    }

    revalidatePath("/", "layout");
  } catch (error) {
    console.error("togglePinMessage failed:", error);
  }
}

async function requireNotMuted(conversationId: string, userId: string): Promise<void> {
  const [conversation, participant] = await Promise.all([
    prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { createdById: true, postingLockedAt: true },
    }),
    prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { silencedAt: true },
    }),
  ]);
  if (!conversation) return;
  if (conversation.createdById === userId) return;
  if (participant?.silencedAt || conversation.postingLockedAt) throw new AuthorizationError();
}

async function requireThreadAccess(conversationId: string, user: SessionUser): Promise<void> {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    select: { id: true, leftAt: true },
  });
  if (participant && !participant.leftAt) return;
  if (participant) throw new AuthorizationError();

  if (user.role === Role.STUDENT) {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { studentContext: { select: { userId: true } } },
    });
    if (conversation?.studentContext?.userId === user.id) return;
  }
  throw new AuthorizationError();
}
