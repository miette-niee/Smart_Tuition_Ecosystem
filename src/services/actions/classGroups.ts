"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AttachmentOwner, ConversationKind, MessageKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { attachFile } from "@/services/files/attachments";
import { checkPostAttachment } from "@/lib/uploads";
import { assertOwnsOffering, requireRoleForAction } from "@/middleware/auth/guards";
import { ensureClassGroup, syncClassGroupMembership } from "@/services/messaging/classGroups";
import { newDirectMessage } from "@/services/notifications/alerts";
import { bestEffort } from "@/services/notifications/emit";
import { assertNotMuted } from "@/services/moderation/mutes";
import { moderateStudentText } from "@/services/moderation/profanity";
import { fail, guarded, ok, type ActionResult } from "./result";

const MAX_ATTACHMENTS = 5;

export async function openClassGroup(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    if (!courseOfferingId) return fail("Choose a class.");

    await assertOwnsOffering(user, courseOfferingId);

    const offering = await prisma.courseOffering.findUnique({
      where: { id: courseOfferingId },
      select: { showClassmatesToStudents: true },
    });
    if (!offering) return fail("That class no longer exists.");
    if (!offering.showClassmatesToStudents) {
      return fail(
        "Turn on Show classmates for this class first — a group chat shows every member's name.",
      );
    }

    const conversationId = await ensureClassGroup(courseOfferingId);
    if (!conversationId) return fail("That class no longer exists.");
    await syncClassGroupMembership(courseOfferingId);

    revalidatePath("/", "layout");
    return ok("Class group ready.");
  });
}

export async function openClassGroupFromClass(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
  let target = "";

  const result = await guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
    if (!courseOfferingId) return fail("Choose a class.");
    await assertOwnsOffering(user, courseOfferingId);

    const offering = await prisma.courseOffering.findUnique({
      where: { id: courseOfferingId },
      select: { showClassmatesToStudents: true },
    });
    if (!offering) return fail("That class no longer exists.");
    if (!offering.showClassmatesToStudents) {
      return fail(
        "Turn on Show classmates for this class first — a group chat shows every member's name.",
      );
    }

    const conversationId = await ensureClassGroup(courseOfferingId);
    if (!conversationId) return fail("That class no longer exists.");
    await syncClassGroupMembership(courseOfferingId);

    target = `/tutor/messages?thread=${conversationId}`;
    return ok("Opening the class group.");
  });

  if (result.ok && target) redirect(target);
  return result;
}

export async function sendClassGroupMessage(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(
      Role.TUTOR,
      Role.STUDENT,
      Role.ADMIN,
      Role.SYSTEM_ADMIN,
    );
    const conversationId = String(formData.get("conversationId") ?? "");
    let body = String(formData.get("body") ?? "").trim();

    const files = formData
      .getAll("attachments")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (files.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`);
    }
    if (!body && files.length === 0) {
      return fail("Write something first.", { body: "Write something first." });
    }
    for (const file of files) {
      const problem = await checkPostAttachment(file);
      if (problem) return fail(problem);
    }

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        kind: { in: [ConversationKind.CLASS_GROUP, ConversationKind.CUSTOM] },
        deletedAt: null,
      },
      select: {
        id: true,
        subject: true,
        courseOfferingId: true,
        createdById: true,
        postingLockedAt: true,
      },
    });
    if (!conversation) return fail("That group no longer exists.");

    const membership = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId: user.id } },
      select: { leftAt: true, silencedAt: true },
    });
    if (!membership || membership.leftAt) {
      return fail("You are not in that group.");
    }
    const runsGroup = conversation.createdById === user.id;
    if (membership.silencedAt && !runsGroup) {
      return fail("You have been muted in this group.");
    }
    if (conversation.postingLockedAt && !runsGroup) {
      return fail("Only the tutor can post in this group right now.");
    }

    let moderationWarning: string | null = null;
    if (user.role === Role.STUDENT && conversation.courseOfferingId) {
      const offering = await prisma.courseOffering.findUnique({
        where: { id: conversation.courseOfferingId },
        select: { tutor: { select: { userId: true } } },
      });
      await assertNotMuted(user.id, offering?.tutor.userId);

      const moderated = await moderateStudentText(user.id, body);
      body = moderated.body;
      moderationWarning = moderated.warning;
    }

    const sentAt = new Date();
    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId,
          senderId: user.id,
          body,
          kind: MessageKind.USER,
          createdAt: sentAt,
        },
      });
      await tx.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: sentAt },
      });
      return created;
    });

    for (const file of files) {
      await attachFile({
        ownerType: AttachmentOwner.MESSAGE,
        ownerId: message.id,
        kind: "messages",
        file,
        uploadedById: user.id,
      });
    }

    await bestEffort(async () => {
      const recipients = await prisma.conversationParticipant.findMany({
        where: { conversationId, userId: { not: user.id }, leftAt: null, mutedAt: null },
        select: { userId: true },
      });
      await newDirectMessage(
        recipients.map((recipient) => recipient.userId),
        {
          senderName: user.name,
          preview: body ? body.slice(0, 120) : "Sent an attachment.",
          messageId: message.id,
          href: "/messages",
        },
      );
    });

    revalidatePath("/", "layout");
    return ok(moderationWarning ? `Sent to the group. ${moderationWarning}` : "Sent to the group.");
  });
}
