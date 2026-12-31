"use server";

import { revalidatePath } from "next/cache";
import { ConversationKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { getTutorId } from "@/services/queries/tutor";
import {
  addCustomGroupMembers,
  classMemberIds,
  createCustomGroup,
  removeCustomGroupMember,
} from "@/services/messaging/customGroups";
import { fail, guarded, ok, type ActionResult } from "./result";

const MAX_NAME_LENGTH = 60;
const MAX_MEMBERS = 50;

async function allowedMemberIds(
  userId: string,
  courseOfferingId: string,
): Promise<Set<string> | null> {
  const tutorId = await getTutorId(userId);
  return classMemberIds(tutorId, courseOfferingId);
}

export async function startCustomGroup(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const memberIds = formData.getAll("memberIds").map((entry) => String(entry));

    if (!courseOfferingId) return fail("Choose a class.");
    if (!name) return fail("Name the group.", { name: "Name the group." });
    if (name.length > MAX_NAME_LENGTH) {
      return fail(`Keep the name under ${MAX_NAME_LENGTH} characters.`, {
        name: `Keep the name under ${MAX_NAME_LENGTH} characters.`,
      });
    }
    if (memberIds.length === 0) return fail("Pick at least one student.");
    if (memberIds.length > MAX_MEMBERS) {
      return fail(`A group can hold up to ${MAX_MEMBERS} students.`);
    }

    const allowed = await allowedMemberIds(user.id, courseOfferingId);
    if (!allowed) return fail("That class is not yours, or it does not show classmates.");
    if (memberIds.some((memberId) => !allowed.has(memberId))) {
      return fail("You can only add students from that class.");
    }

    await createCustomGroup(user.id, courseOfferingId, name, memberIds);

    revalidatePath("/", "layout");
    return ok(`${name} is ready.`);
  });
}

async function ownedGroup(conversationId: string, userId: string) {
  return prisma.conversation.findFirst({
    where: {
      id: conversationId,
      kind: ConversationKind.CUSTOM,
      deletedAt: null,
      createdById: userId,
    },
    select: { id: true, subject: true, courseOfferingId: true },
  });
}

export async function addStudentsToCustomGroup(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const conversationId = String(formData.get("conversationId") ?? "");
    const memberIds = formData.getAll("memberIds").map((entry) => String(entry));

    const conversation = await ownedGroup(conversationId, user.id);
    if (!conversation) return fail("Only the tutor who created the group can add students.");
    if (!conversation.courseOfferingId) return fail("That group is not linked to a class.");
    if (memberIds.length === 0) return fail("Pick at least one student.");
    if (memberIds.length > MAX_MEMBERS) {
      return fail(`A group can hold up to ${MAX_MEMBERS} students.`);
    }

    const allowed = await allowedMemberIds(user.id, conversation.courseOfferingId);
    if (!allowed) return fail("That class is not yours, or it does not show classmates.");
    if (memberIds.some((memberId) => !allowed.has(memberId))) {
      return fail("You can only add students from that class.");
    }

    const joined = await addCustomGroupMembers(
      conversationId,
      conversation.subject ?? "Group",
      memberIds,
    );
    if (joined.length === 0) return fail("They are already in the group.");

    revalidatePath("/", "layout");
    return ok(joined.length === 1 ? "Student added." : `${joined.length} students added.`);
  });
}

export async function removeStudentFromCustomGroup(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const conversationId = String(formData.get("conversationId") ?? "");
    const memberId = String(formData.get("memberId") ?? "");

    const conversation = await ownedGroup(conversationId, user.id);
    if (!conversation) return fail("Only the tutor who created the group can remove students.");
    if (memberId === user.id) return fail("You cannot remove yourself from your own group.");

    const removed = await removeCustomGroupMember(conversationId, memberId);
    if (!removed) return fail("They are not in the group.");

    revalidatePath("/", "layout");
    return ok("Student removed.");
  });
}
