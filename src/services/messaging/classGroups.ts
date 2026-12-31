import { ConversationKind, ConversationRole, MessageKind } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { admissionsFor } from "@/services/messaging/participants";
import { DAY_NAMES, formatTimeRange } from "@/lib/format";
import { addedToGroup } from "@/services/notifications/alerts";
import { pruneCustomGroupsForOffering } from "@/services/messaging/customGroups";

export interface MembershipChange {
  joined: string[];
  left: string[];
}

export function classGroupName(offering: {
  subject: { name: string };
  dayOfWeek: number;
  startTime: number;
  endTime: number;
}): string {
  return `${offering.subject.name} — ${DAY_NAMES[offering.dayOfWeek]} ${formatTimeRange(offering.startTime, offering.endTime)}`;
}

async function offeringForGroup(courseOfferingId: string) {
  return prisma.courseOffering.findUnique({
    where: { id: courseOfferingId },
    select: {
      id: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      subject: { select: { name: true } },
      tutor: { select: { userId: true } },
      enrolments: {
        where: { status: "ACTIVE" },
        select: { student: { select: { userId: true, user: { select: { name: true } } } } },
      },
    },
  });
}

export async function ensureClassGroup(courseOfferingId: string): Promise<string | null> {
  const existing = await prisma.conversation.findFirst({
    where: { kind: ConversationKind.CLASS_GROUP, courseOfferingId, deletedAt: null },
    select: { id: true },
  });
  if (existing) return existing.id;

  const offering = await offeringForGroup(courseOfferingId);
  if (!offering) return null;

  const created = await prisma.conversation.create({
    data: {
      kind: ConversationKind.CLASS_GROUP,
      courseOfferingId,
      subject: classGroupName(offering),
      createdById: offering.tutor.userId,
      conversationParticipants: {
        create: [
          { userId: offering.tutor.userId, participantRole: ConversationRole.TUTOR },
          ...offering.enrolments.map((enrolment) => ({
            userId: enrolment.student.userId,
            participantRole: ConversationRole.STUDENT,
          })),
        ],
      },
    },
    select: { id: true },
  });
  return created.id;
}

export async function syncClassGroupMembership(
  courseOfferingId: string,
): Promise<MembershipChange> {
  const unchanged: MembershipChange = { joined: [], left: [] };

  await pruneCustomGroupsForOffering(courseOfferingId);

  const conversation = await prisma.conversation.findFirst({
    where: { kind: ConversationKind.CLASS_GROUP, courseOfferingId, deletedAt: null },
    select: { id: true, subject: true },
  });
  if (!conversation) return unchanged;

  const offering = await offeringForGroup(courseOfferingId);
  if (!offering) return unchanged;

  const nameByUserId = new Map(
    offering.enrolments.map((enrolment) => [
      enrolment.student.userId,
      enrolment.student.user.name,
    ]),
  );
  const shouldBeIn = new Set([offering.tutor.userId, ...nameByUserId.keys()]);

  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId: conversation.id },
    select: { id: true, userId: true, leftAt: true },
  });
  const now = new Date();
  const { joined, admit } = admissionsFor(
    conversation.id,
    shouldBeIn,
    participants,
    (userId) =>
      userId === offering.tutor.userId ? ConversationRole.TUTOR : ConversationRole.STUDENT,
    now,
  );
  const departing = participants.filter(
    (participant) => !shouldBeIn.has(participant.userId) && !participant.leftAt,
  );
  const left = departing.map((participant) => participant.userId);
  if (joined.length === 0 && left.length === 0) return unchanged;

  await prisma.$transaction(async (tx) => {
    await admit(tx);
    await tx.conversationParticipant.updateMany({
      where: { id: { in: departing.map((participant) => participant.id) } },
      data: { leftAt: now },
    });
  });

  const names = new Map(
    (
      await prisma.user.findMany({
        where: { id: { in: [...joined, ...left] } },
        select: { id: true, name: true },
      })
    ).map((user) => [user.id, user.name]),
  );

  await prisma.message.createMany({
    data: [
      ...joined.map((userId) => ({
        conversationId: conversation.id,
        senderId: userId,
        kind: MessageKind.SYSTEM,
        body: `${names.get(userId) ?? "A student"} joined the group`,
      })),
      ...left.map((userId) => ({
        conversationId: conversation.id,
        senderId: userId,
        kind: MessageKind.SYSTEM,
        body: `${names.get(userId) ?? "A student"} left the group`,
      })),
    ],
  });

  const newStudents = joined.filter((userId) => userId !== offering.tutor.userId);
  if (newStudents.length > 0) {
    await addedToGroup(newStudents, {
      groupName: conversation.subject ?? classGroupName(offering),
      groupId: conversation.id,
    });
  }

  return { joined, left };
}
