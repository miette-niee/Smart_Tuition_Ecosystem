import { ConversationKind, ConversationRole, MessageKind } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { admissionsFor } from "@/services/messaging/participants";
import { addedToGroup } from "@/services/notifications/alerts";
import { DAY_NAMES, formatTimeRange } from "@/lib/format";

export interface GroupCandidate {
  userId: string;
  name: string;
  standard: string;
}

export interface CandidateClass {
  courseOfferingId: string;
  name: string;
  students: GroupCandidate[];
}

export async function candidateClassesForTutor(tutorId: string): Promise<CandidateClass[]> {
  const offerings = await prisma.courseOffering.findMany({
    where: {
      tutorId,
      deletedAt: null,
      archivedAt: null,
      showClassmatesToStudents: true,
    },
    select: {
      id: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      subject: { select: { name: true } },
      enrolments: {
        where: { status: "ACTIVE" },
        select: {
          student: {
            select: {
              userId: true,
              user: { select: { name: true } },
              gradeLevel: { select: { label: true } },
            },
          },
        },
      },
    },
  });

  return offerings
    .map((offering) => ({
      courseOfferingId: offering.id,
      name: `${offering.subject.name} — ${DAY_NAMES[offering.dayOfWeek]} ${formatTimeRange(offering.startTime, offering.endTime)}`,
      students: offering.enrolments
        .map((enrolment) => ({
          userId: enrolment.student.userId,
          name: enrolment.student.user.name,
          standard: enrolment.student.gradeLevel.label,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .filter((offering) => offering.students.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function classMemberIds(tutorId: string, courseOfferingId: string): Promise<Set<string> | null> {
  const offering = await prisma.courseOffering.findFirst({
    where: {
      id: courseOfferingId,
      tutorId,
      deletedAt: null,
      archivedAt: null,
      showClassmatesToStudents: true,
    },
    select: {
      enrolments: {
        where: { status: "ACTIVE" },
        select: { student: { select: { userId: true } } },
      },
    },
  });
  if (!offering) return null;
  return new Set(offering.enrolments.map((enrolment) => enrolment.student.userId));
}

async function postSystemMessages(
  conversationId: string,
  lines: { senderId: string; body: string }[],
): Promise<void> {
  if (lines.length === 0) return;
  await prisma.message.createMany({
    data: lines.map((line) => ({
      conversationId,
      senderId: line.senderId,
      kind: MessageKind.SYSTEM,
      body: line.body,
    })),
  });
}

export async function createCustomGroup(
  creatorUserId: string,
  courseOfferingId: string,
  name: string,
  memberUserIds: string[],
): Promise<string> {
  const members = [...new Set(memberUserIds)].filter((userId) => userId !== creatorUserId);

  const conversation = await prisma.conversation.create({
    data: {
      kind: ConversationKind.CUSTOM,
      courseOfferingId,
      subject: name,
      createdById: creatorUserId,
      conversationParticipants: {
        create: [
          { userId: creatorUserId, participantRole: ConversationRole.TUTOR },
          ...members.map((userId) => ({
            userId,
            participantRole: ConversationRole.STUDENT,
          })),
        ],
      },
    },
    select: { id: true },
  });

  await postSystemMessages(conversation.id, [
    { senderId: creatorUserId, body: `${name} was created` },
  ]);

  if (members.length > 0) {
    await addedToGroup(members, { groupName: name, groupId: conversation.id });
  }

  return conversation.id;
}

export async function addCustomGroupMembers(
  conversationId: string,
  groupName: string,
  memberUserIds: string[],
): Promise<string[]> {
  const wanted = [...new Set(memberUserIds)];
  if (wanted.length === 0) return [];

  const existing = await prisma.conversationParticipant.findMany({
    where: { conversationId, userId: { in: wanted } },
    select: { id: true, userId: true, leftAt: true },
  });

  const { joined, admit } = admissionsFor(
    conversationId,
    wanted,
    existing,
    () => ConversationRole.STUDENT,
    new Date(),
  );
  if (joined.length === 0) return [];

  await prisma.$transaction(admit);

  const names = await prisma.user.findMany({
    where: { id: { in: joined } },
    select: { id: true, name: true },
  });
  await postSystemMessages(
    conversationId,
    names.map((user) => ({ senderId: user.id, body: `${user.name} joined the group` })),
  );

  await addedToGroup(joined, { groupName, groupId: conversationId });

  return joined;
}

export async function removeCustomGroupMember(
  conversationId: string,
  userId: string,
): Promise<boolean> {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    select: { id: true, leftAt: true, user: { select: { name: true } } },
  });
  if (!participant || participant.leftAt) return false;

  await prisma.conversationParticipant.update({
    where: { id: participant.id },
    data: { leftAt: new Date() },
  });
  await postSystemMessages(conversationId, [
    { senderId: userId, body: `${participant.user.name} left the group` },
  ]);

  return true;
}

export async function pruneCustomGroupsForOffering(courseOfferingId: string): Promise<void> {
  const groups = await prisma.conversation.findMany({
    where: { kind: ConversationKind.CUSTOM, courseOfferingId, deletedAt: null },
    select: {
      id: true,
      createdById: true,
      conversationParticipants: {
        where: { leftAt: null },
        select: { userId: true },
      },
    },
  });
  if (groups.length === 0) return;

  const enrolments = await prisma.enrolment.findMany({
    where: { courseOfferingId, status: "ACTIVE" },
    select: { student: { select: { userId: true } } },
  });
  const stillEnrolled = new Set(enrolments.map((enrolment) => enrolment.student.userId));

  for (const group of groups) {
    for (const participant of group.conversationParticipants) {
      if (participant.userId === group.createdById) continue;
      if (stillEnrolled.has(participant.userId)) continue;
      await removeCustomGroupMember(group.id, participant.userId);
    }
  }
}
