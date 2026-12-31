"use server";

import { revalidatePath } from "next/cache";
import { AttachmentOwner, CommentOwner, PinOwner, ReactionOwner, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertOwnsOffering,
  assertOwnsOfferingsSameSubject,
  requireRoleForAction,
  requireStudentProfile,
  type SessionUser,
} from "@/middleware/auth/guards";
import { REACTION_EMOJI, toggleReaction } from "@/services/reactions";
import { checkCommentImage, checkPostAttachment } from "@/lib/uploads";
import { attachFile, countAttachments, detachAllFor, detachFile } from "@/services/files/attachments";
import { parseOptionalDateTime } from "@/lib/format";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { classPostCommented, classPostPublished } from "@/services/notifications/alerts";
import { assertNotMuted } from "@/services/moderation/mutes";
import { moderateStudentText } from "@/services/moderation/profanity";
import { fail, guarded, ok, type ActionResult } from "./result";

async function assertCanReachOffering(
  user: SessionUser,
  courseOfferingId: string,
): Promise<ActionResult | null> {
  if (user.role === Role.STUDENT) {
    const student = await requireStudentProfile(user.id);
    const enrolled = await prisma.enrolment.findFirst({
      where: { studentId: student.id, status: "ACTIVE", courseOfferingId },
      select: { id: true },
    });
    if (!enrolled) return fail("That class is not on your timetable.");
    return null;
  }
  await assertOwnsOffering(user, courseOfferingId);
  return null;
}

async function announceClassPost(postId: string): Promise<void> {
  try {
    const post = await prisma.classPost.findUnique({
      where: { id: postId },
      select: {
        courseOfferingId: true,
        courseOffering: { select: { subject: { select: { name: true } } } },
      },
    });
    if (!post) return;
    await classPostPublished(post.courseOfferingId, {
      subject: post.courseOffering.subject.name,
      postId,
    });
  } catch (error) {
    console.error("Could not send the announceClassPost notification:", error);
  }
}

export async function postClassAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const courseOfferingIds = formData.getAll("courseOfferingId").map(String).filter(Boolean);
    const body = String(formData.get("body") ?? "").trim();

    const files = formData.getAll("image").filter((f): f is File => f instanceof File && f.size > 0);
    if (!body && files.length === 0) return fail("Write something or attach a file.");
    if (files.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`);
    }
    for (const file of files) {
      const problem = await checkPostAttachment(file);
      if (problem) return fail(problem);
    }

    const scheduledAt = parseOptionalDateTime(formData.get("scheduledAt"));
    const autoArchiveAt = parseOptionalDateTime(formData.get("autoArchiveAt"));
    if (scheduledAt && autoArchiveAt && autoArchiveAt <= scheduledAt) {
      return fail("Auto-archive has to be after the post time.", {
        autoArchiveAt: "Has to be after the post time.",
      });
    }
    const isDraft = String(formData.get("intent") ?? "") === "draft";

    if (courseOfferingIds.length === 0) return fail("Choose a class.");
    await assertOwnsOfferingsSameSubject(user, courseOfferingIds);

    for (const courseOfferingId of courseOfferingIds) {
      const post = await prisma.classPost.create({
        data: { courseOfferingId, authorId: user.id, body, scheduledAt, autoArchiveAt, isDraft },
      });

      for (const [index, file] of files.entries()) {
        await attachFile({
          ownerType: AttachmentOwner.CLASS_POST,
          ownerId: post.id,
          kind: "comments",
          file,
          uploadedById: user.id,
          sortOrder: index,
        });
      }

      if (!isDraft && (!scheduledAt || scheduledAt <= new Date())) {
        await announceClassPost(post.id);
      }
    }

    revalidatePath("/", "layout");
    const suffix = courseOfferingIds.length > 1 ? ` to ${courseOfferingIds.length} classes` : "";
    return ok(
      isDraft
        ? `Saved as draft${suffix}.`
        : scheduledAt && scheduledAt > new Date()
          ? `Scheduled${suffix}.`
          : `Published${suffix}.`,
    );
  });
}

export async function editClassAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const announcementId = String(formData.get("announcementId") ?? "");
    const body = String(formData.get("body") ?? "").trim();
    if (!body) return fail("Write something first.", { body: "Write something first." });

    const post = await prisma.classPost.findUnique({
      where: { id: announcementId },
      select: { courseOfferingId: true },
    });
    if (!post) return fail("That post no longer exists.");
    await assertOwnsOffering(user, post.courseOfferingId);

    const scheduledAt = parseOptionalDateTime(formData.get("scheduledAt"));
    const autoArchiveAt = parseOptionalDateTime(formData.get("autoArchiveAt"));
    if (scheduledAt && autoArchiveAt && autoArchiveAt <= scheduledAt) {
      return fail("Auto-archive has to be after the post time.", {
        autoArchiveAt: "Has to be after the post time.",
      });
    }

    const newFiles = formData
      .getAll("image")
      .filter((f): f is File => f instanceof File && f.size > 0);
    const removeAttachmentIds = formData.getAll("removeAttachmentIds").map(String).filter(Boolean);

    const currentCount = await countAttachments(AttachmentOwner.CLASS_POST, announcementId);
    const remainingExisting = Math.max(0, currentCount - removeAttachmentIds.length);
    if (remainingExisting + newFiles.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`);
    }
    for (const file of newFiles) {
      const problem = await checkPostAttachment(file);
      if (problem) return fail(problem);
    }

    await prisma.classPost.update({
      where: { id: announcementId },
      data: { body, scheduledAt, autoArchiveAt, editedAt: new Date() },
    });

    for (const id of removeAttachmentIds) {
      await detachFile(id, {
        ownerType: AttachmentOwner.CLASS_POST,
        ownerId: announcementId,
      });
    }

    for (const [index, file] of newFiles.entries()) {
      await attachFile({
        ownerType: AttachmentOwner.CLASS_POST,
        ownerId: announcementId,
        kind: "comments",
        file,
        uploadedById: user.id,
        sortOrder: currentCount - removeAttachmentIds.length + index,
      });
    }

    revalidatePath("/", "layout");
    return ok("Post updated.");
  });
}

export async function publishClassAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const announcementId = String(formData.get("announcementId") ?? "");

    const post = await prisma.classPost.findUnique({
      where: { id: announcementId },
      select: { courseOfferingId: true },
    });
    if (!post) return fail("That post no longer exists.");
    await assertOwnsOffering(user, post.courseOfferingId);

    await prisma.classPost.update({
      where: { id: announcementId },
      data: { isDraft: false, createdAt: new Date() },
    });
    await announceClassPost(announcementId);

    revalidatePath("/", "layout");
    return ok("Published.");
  });
}

export async function archiveClassAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const announcementId = String(formData.get("announcementId") ?? "");

    const post = await prisma.classPost.findUnique({
      where: { id: announcementId },
      select: { courseOfferingId: true, archivedAt: true, autoArchiveAt: true },
    });
    if (!post) return fail("That post no longer exists.");
    await assertOwnsOffering(user, post.courseOfferingId);

    const wasArchived =
      post.archivedAt !== null || (post.autoArchiveAt !== null && post.autoArchiveAt <= new Date());
    await prisma.classPost.update({
      where: { id: announcementId },
      data: {
        archivedAt: wasArchived ? null : new Date(),
        ...(wasArchived ? { autoArchiveAt: null } : {}),
      },
    });

    revalidatePath("/", "layout");
    return ok(wasArchived ? "Unarchived." : "Archived.");
  });
}

export async function commentOnClassAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.TUTOR);
    const announcementId = String(formData.get("announcementId") ?? "");
    let body = String(formData.get("body") ?? "").trim();

    const file = formData.get("image");
    const hasImage = file instanceof File && file.size > 0;
    if (!body && !hasImage) return fail("Write something or attach an image.");

    if (hasImage) {
      const problem = await checkCommentImage(file as File);
      if (problem) return fail(problem);
    }

    const post = await prisma.classPost.findUnique({
      where: { id: announcementId },
      select: { courseOfferingId: true },
    });
    if (!post) return fail("That post no longer exists.");

    const denied = await assertCanReachOffering(user, post.courseOfferingId);
    if (denied) return denied;

    let moderationWarning: string | null = null;
    if (user.role === Role.STUDENT) {
      const offering = await prisma.courseOffering.findUnique({
        where: { id: post.courseOfferingId },
        select: { tutor: { select: { userId: true } } },
      });
      await assertNotMuted(user.id, offering?.tutor.userId);

      const moderated = await moderateStudentText(user.id, body);
      body = moderated.body;
      moderationWarning = moderated.warning;
    }

    const comment = await prisma.comment.create({
      data: { ownerType: CommentOwner.CLASS_POST, ownerId: announcementId, authorId: user.id, body },
    });

    if (hasImage) {
      await attachFile({
        ownerType: AttachmentOwner.COMMENT,
        ownerId: comment.id,
        kind: "comments",
        file: file as File,
        uploadedById: user.id,
      });
    }

    const offering = await prisma.courseOffering.findUnique({
      where: { id: post.courseOfferingId },
      select: { tutor: { select: { userId: true } }, subject: { select: { name: true } } },
    });
    if (offering && offering.tutor.userId !== user.id) {
      await classPostCommented(offering.tutor.userId, {
        commenterName: user.name,
        subject: offering.subject.name,
        commentId: comment.id,
      });
    }

    revalidatePath("/", "layout");
    return ok(moderationWarning ? `Comment posted. ${moderationWarning}` : "Comment posted.");
  });
}

export async function reactToClassAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.TUTOR);
    const announcementId = String(formData.get("announcementId") ?? "");
    const emoji = String(formData.get("emoji") ?? "");
    if (!REACTION_EMOJI.includes(emoji as (typeof REACTION_EMOJI)[number])) {
      return fail("Not a reaction this app offers.");
    }

    const post = await prisma.classPost.findUnique({
      where: { id: announcementId },
      select: { courseOfferingId: true },
    });
    if (!post) return fail("That post no longer exists.");

    const denied = await assertCanReachOffering(user, post.courseOfferingId);
    if (denied) return denied;

    await toggleReaction(ReactionOwner.CLASS_POST, announcementId, user.id, emoji);

    revalidatePath("/", "layout");
    return ok();
  });
}

export async function deleteClassAnnouncementComment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.TUTOR);
    const commentId = String(formData.get("commentId") ?? "");

    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      select: { authorId: true, deletedAt: true, ownerId: true },
    });
    if (!comment || comment.deletedAt) return fail("That comment no longer exists.");

    if (user.role === Role.STUDENT) {
      if (comment.authorId !== user.id) {
        return fail("You can only remove your own comment.");
      }
    } else {
      const post = await prisma.classPost.findUnique({
        where: { id: comment.ownerId },
        select: { courseOfferingId: true },
      });
      if (!post) return fail("That post no longer exists.");
      await assertOwnsOffering(user, post.courseOfferingId);
    }

    await prisma.comment.update({
      where: { id: commentId },
      data: { deletedAt: new Date(), deletedById: user.id },
    });

    revalidatePath("/", "layout");
    return ok("Comment removed.");
  });
}

export async function deleteClassAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const announcementId = String(formData.get("announcementId") ?? "");

    const post = await prisma.classPost.findUnique({
      where: { id: announcementId },
      select: { courseOfferingId: true },
    });
    if (!post) return fail("That post no longer exists.");
    await assertOwnsOffering(user, post.courseOfferingId);

    await prisma.$transaction(async (tx) => {
      await detachAllFor(AttachmentOwner.CLASS_POST, announcementId, tx);
      await tx.comment.deleteMany({
        where: { ownerType: CommentOwner.CLASS_POST, ownerId: announcementId },
      });
      await tx.reaction.deleteMany({
        where: { ownerType: ReactionOwner.CLASS_POST, ownerId: announcementId },
      });
      await tx.pin.deleteMany({
        where: { ownerType: PinOwner.CLASS_POST, ownerId: announcementId },
      });
      await tx.classPost.delete({ where: { id: announcementId } });
    });

    revalidatePath("/", "layout");
    return ok("Post removed.");
  });
}

export async function togglePinClassAnnouncement(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const announcementId = String(formData.get("announcementId") ?? "");

    const post = await prisma.classPost.findUnique({
      where: { id: announcementId },
      select: { courseOfferingId: true, pinned: true },
    });
    if (!post) return fail("That post no longer exists.");
    await assertOwnsOffering(user, post.courseOfferingId);

    await prisma.classPost.update({
      where: { id: announcementId },
      data: { pinned: !post.pinned },
    });

    revalidatePath("/", "layout");
    return ok(post.pinned ? "Unpinned." : "Pinned to the top.");
  });
}

export async function togglePersonalAnnouncementPin(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const announcementId = String(formData.get("announcementId") ?? "");

    const post = await prisma.classPost.findUnique({
      where: { id: announcementId },
      select: { courseOfferingId: true },
    });
    if (!post) return fail("That post no longer exists.");
    const denied = await assertCanReachOffering(user, post.courseOfferingId);
    if (denied) return denied;

    const where = {
      ownerType_ownerId_userId: {
        ownerType: PinOwner.CLASS_POST,
        ownerId: announcementId,
        userId: user.id,
      },
    };
    const existing = await prisma.pin.findUnique({ where });

    if (existing) {
      await prisma.pin.delete({ where: { id: existing.id } });
      revalidatePath("/", "layout");
      return ok("Unpinned.");
    }

    await prisma.pin.create({
      data: { ownerType: PinOwner.CLASS_POST, ownerId: announcementId, userId: user.id },
    });
    revalidatePath("/", "layout");
    return ok("Pinned to the top of your view.");
  });
}

export async function reactToClassAnnouncementComment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.TUTOR);
    const commentId = String(formData.get("commentId") ?? "");
    const emoji = String(formData.get("emoji") ?? "");
    if (!REACTION_EMOJI.includes(emoji as (typeof REACTION_EMOJI)[number])) {
      return fail("Not a reaction this app offers.");
    }

    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      select: { ownerId: true },
    });
    if (!comment) return fail("That comment no longer exists.");

    const post = await prisma.classPost.findUnique({
      where: { id: comment.ownerId },
      select: { courseOfferingId: true },
    });
    if (!post) return fail("That post no longer exists.");

    const denied = await assertCanReachOffering(user, post.courseOfferingId);
    if (denied) return denied;

    await toggleReaction(ReactionOwner.COMMENT, commentId, user.id, emoji);

    revalidatePath("/", "layout");
    return ok();
  });
}
