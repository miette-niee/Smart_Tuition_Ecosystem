import { ConversationKind, ConversationRole } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { getSessionUser } from "@/middleware/auth/guards";
import type { Conversation } from "@/components/feature/MessagesPanel";
import { loadConversationMessages } from "@/services/conversations";

const OTHER_PARTY_ROLES: ReadonlySet<ConversationRole> = new Set([
  ConversationRole.TUTOR,
  ConversationRole.PARENT,
  ConversationRole.STUDENT,
  ConversationRole.DRIVER,
]);

export async function getAdminThreads() {
  const admin = await getSessionUser();
  const adminUserId = admin?.id ?? "";
  const conversations = await prisma.conversation.findMany({
    where: { kind: ConversationKind.ADMIN_SUPPORT },
    include: {
      conversationParticipants: {
        include: { user: { select: { id: true, name: true, role: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const threads = await Promise.all(
    conversations.map(async (conversation) => {
      const otherParticipant = conversation.conversationParticipants.find(
        (p) => p.participantRole !== null && OTHER_PARTY_ROLES.has(p.participantRole),
      );
      return {
        id: conversation.id,
        otherUser: otherParticipant?.user ?? { id: "", name: "Unknown", role: "ADMIN" as const },
        createdAt: conversation.createdAt,
        mutedByAdmin: conversation.conversationParticipants.some(
          (participant) =>
            participant.participantRole === ConversationRole.ADMIN &&
            participant.mutedAt !== null,
        ),
        messages: await loadConversationMessages(conversation.id, adminUserId),
      };
    }),
  );

  return threads.sort((a, b) => {
    const aLast = a.messages.at(-1)?.createdAt ?? a.createdAt;
    const bLast = b.messages.at(-1)?.createdAt ?? b.createdAt;
    return bLast.getTime() - aLast.getTime();
  });
}

export async function getMyAdminThread(userId: string) {
  const conversation = await prisma.conversation.findFirst({
    where: {
      kind: ConversationKind.ADMIN_SUPPORT,
      conversationParticipants: { some: { userId } },
    },
    select: { id: true },
  });
  if (!conversation) return null;

  const [participant, messages] = await Promise.all([
    prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: conversation.id, userId } },
      select: { mutedAt: true },
    }),
    loadConversationMessages(conversation.id, userId),
  ]);

  return { id: conversation.id, mutedByOther: participant?.mutedAt != null, messages };
}

export async function toAdminConversation(
  thread: Awaited<ReturnType<typeof getMyAdminThread>>,
): Promise<Conversation> {
  const messages = thread?.messages ?? [];
  return {
    id: "admin",
    threadId: thread?.id ?? null,
    otherName: "Admin",
    subtitle: "Center administration",
    studentId: "",
    tutorId: "",
    muted: thread?.mutedByOther ?? false,
    kind: "admin",
    messages: messages.map((message) => ({
      id: message.id,
      senderId: message.senderId,
      body: message.body,
      attachments: message.attachments,
      deliveredAt: message.deliveredAt,
      readAt: message.readAt,
      unreadByViewer: message.unreadByViewer,
      editedAt: message.editedAt,
      deletedAt: message.deletedAt,
      pinnedByMe: false,
      createdAt: message.createdAt,
      pings: message.pings,
    })),
  };
}
