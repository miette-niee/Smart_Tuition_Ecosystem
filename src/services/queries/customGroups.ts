import { ConversationKind } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { loadConversationMessages, type LoadedConversationMessage } from "@/services/conversations";

export interface CustomGroupThread {
  id: string;
  courseOfferingId: string | null;
  name: string;
  memberCount: number;
  muted: boolean;
  ownedByViewer: boolean;
  createdAt: Date;
  messages: LoadedConversationMessage[];
  members: { id: string; studentId: string | null; name: string; silenced: boolean }[];
  ownerId: string;
  ownerName: string;
  runByViewer: boolean;
  postingLocked: boolean;
  silencedIsMe: boolean;
}

export async function getCustomGroupThreads(userId: string): Promise<CustomGroupThread[]> {
  const conversations = await prisma.conversation.findMany({
    where: {
      kind: ConversationKind.CUSTOM,
      deletedAt: null,
      conversationParticipants: { some: { userId, leftAt: null } },
    },
    select: {
      id: true,
      subject: true,
      courseOfferingId: true,
      createdAt: true,
      createdById: true,
      postingLockedAt: true,
      createdBy: { select: { name: true } },
      conversationParticipants: {
        where: { leftAt: null },
        select: {
          userId: true,
          mutedAt: true,
          silencedAt: true,
          user: {
            select: { name: true, studentProfile: { select: { id: true } } },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  const threads = await Promise.all(
    conversations.map(async (conversation) => ({
      id: conversation.id,
      courseOfferingId: conversation.courseOfferingId,
      name: conversation.subject ?? "Group",
      memberCount: conversation.conversationParticipants.length,
      muted:
        conversation.conversationParticipants.find(
          (participant) => participant.userId === userId,
        )?.mutedAt != null,
      ownedByViewer: conversation.createdById === userId,
      createdAt: conversation.createdAt,
      messages: await loadConversationMessages(conversation.id, userId),
      members: conversation.conversationParticipants
        .filter((participant) => participant.userId !== conversation.createdById)
        .map((participant) => ({
          id: participant.userId,
          studentId: participant.user.studentProfile?.id ?? null,
          name: participant.user.name,
          silenced: participant.silencedAt != null,
        })),
      ownerId: conversation.createdById,
      ownerName: conversation.createdBy.name,
      runByViewer: conversation.createdById === userId,
      postingLocked: conversation.postingLockedAt != null,
      silencedIsMe:
        conversation.conversationParticipants.find(
          (participant) => participant.userId === userId,
        )?.silencedAt != null,
    })),
  );

  return threads.sort((a, b) => {
    const aLast = a.messages.at(-1)?.createdAt ?? a.createdAt;
    const bLast = b.messages.at(-1)?.createdAt ?? b.createdAt;
    return bLast.getTime() - aLast.getTime();
  });
}
