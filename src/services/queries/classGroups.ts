import { ConversationKind } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { loadConversationMessages, type LoadedConversationMessage } from "@/services/conversations";
import { classGroupName } from "@/services/messaging/classGroups";
import { DAY_NAMES, formatTimeRange } from "@/lib/format";

export interface ClassGroupThread {
  id: string;
  courseOfferingId: string;
  name: string;
  memberCount: number;
  muted: boolean;
  runByViewer: boolean;
  postingLocked: boolean;
  silencedIsMe: boolean;
  createdAt: Date;
  messages: LoadedConversationMessage[];
  info: {
    subject: string;
    schedule: string;
    room: string | null;
    tutorName: string;
    students: { id: string; memberUserId: string; name: string; silenced: boolean }[];
  } | null;
}

export interface StartableClassGroup {
  courseOfferingId: string;
  name: string;
  studentCount: number;
}

async function threadsForParticipant(userId: string): Promise<ClassGroupThread[]> {
  const conversations = await prisma.conversation.findMany({
    where: {
      kind: ConversationKind.CLASS_GROUP,
      deletedAt: null,
      conversationParticipants: { some: { userId, leftAt: null } },
    },
    select: {
      id: true,
      subject: true,
      createdAt: true,
      courseOfferingId: true,
      createdById: true,
      postingLockedAt: true,
      conversationParticipants: {
        where: { leftAt: null },
        select: { userId: true, mutedAt: true, silencedAt: true },
      },
      courseOffering: {
        select: {
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          subject: { select: { name: true } },
          room: { select: { name: true } },
          tutor: { select: { user: { select: { name: true } } } },
          enrolments: {
            where: { status: "ACTIVE" },
            select: {
              student: { select: { id: true, userId: true, user: { select: { name: true } } } },
            },
          },
        },
      },
    },
  });

  const threads = await Promise.all(
    conversations.map(async (conversation) => ({
      id: conversation.id,
      courseOfferingId: conversation.courseOfferingId ?? "",
      name: conversation.subject ?? "Class group",
      memberCount: conversation.conversationParticipants.length,
      muted:
        conversation.conversationParticipants.find(
          (participant) => participant.userId === userId,
        )?.mutedAt != null,
      runByViewer: conversation.createdById === userId,
      postingLocked: conversation.postingLockedAt != null,
      silencedIsMe:
        conversation.conversationParticipants.find(
          (participant) => participant.userId === userId,
        )?.silencedAt != null,
      createdAt: conversation.createdAt,
      messages: await loadConversationMessages(conversation.id, userId),
      info: conversation.courseOffering
        ? {
            subject: conversation.courseOffering.subject.name,
            schedule: `${DAY_NAMES[conversation.courseOffering.dayOfWeek]} ${formatTimeRange(
              conversation.courseOffering.startTime,
              conversation.courseOffering.endTime,
            )}`,
            room: conversation.courseOffering.room?.name ?? null,
            tutorName: conversation.courseOffering.tutor.user.name,
            students: conversation.courseOffering.enrolments.map((enrolment) => ({
              id: enrolment.student.id,
              memberUserId: enrolment.student.userId,
              name: enrolment.student.user.name,
              silenced: conversation.conversationParticipants.some(
                (participant) =>
                  participant.userId === enrolment.student.userId && participant.silencedAt != null,
              ),
            })),
          }
        : null,
    })),
  );

  return threads.sort((a, b) => {
    const aLast = a.messages.at(-1)?.createdAt ?? a.createdAt;
    const bLast = b.messages.at(-1)?.createdAt ?? b.createdAt;
    return bLast.getTime() - aLast.getTime();
  });
}

export async function getClassGroupThreads(userId: string): Promise<ClassGroupThread[]> {
  return threadsForParticipant(userId);
}

export async function getStartableClassGroups(tutorId: string): Promise<StartableClassGroup[]> {
  const offerings = await prisma.courseOffering.findMany({
    where: {
      tutorId,
      deletedAt: null,
      archivedAt: null,
      showClassmatesToStudents: true,
      conversations: { none: { kind: ConversationKind.CLASS_GROUP, deletedAt: null } },
    },
    select: {
      id: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      subject: { select: { name: true } },
      _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
    },
  });

  return offerings
    .filter((offering) => offering._count.enrolments > 0)
    .map((offering) => ({
      courseOfferingId: offering.id,
      name: classGroupName(offering),
      studentCount: offering._count.enrolments,
    }));
}

export async function classGroupMembers(conversationId: string) {
  return prisma.conversationParticipant.findMany({
    where: { conversationId, leftAt: null },
    select: {
      userId: true,
      participantRole: true,
      user: { select: { name: true } },
    },
    orderBy: [{ participantRole: "asc" }, { joinedAt: "asc" }],
  });
}
