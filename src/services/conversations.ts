import {
  AttachmentOwner,
  ConversationKind,
  ConversationRole,
  MessageKind,
  MessageRefKind,
  PinOwner,
  type Role,
} from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { attachmentsByOwner } from "@/services/files/attachments";
import { pingsForMessage, resolvePingsFor, type ResolvedPing } from "@/services/queries/pings";
import type { PingableKind } from "@/services/pings";

export function messagePreview(body: string, hasAttachment: boolean): string {
  const trimmed = body.trim();
  if (trimmed) return trimmed.length > 120 ? `${trimmed.slice(0, 117)}...` : trimmed;
  return hasAttachment ? "Sent an attachment." : "Open Messages to read it.";
}

export function conversationRoleFor(role: Role): ConversationRole {
  switch (role) {
    case "TUTOR":
      return ConversationRole.TUTOR;
    case "PARENT":
      return ConversationRole.PARENT;
    case "STUDENT":
      return ConversationRole.STUDENT;
    default:
      return ConversationRole.ADMIN;
  }
}

export interface LoadedConversationMessage {
  id: string;
  senderId: string;
  body: string;
  system: boolean;
  attachments: { id: string; url: string; fileName: string; sizeBytes: number }[];
  deliveredAt: Date | null;
  readAt: Date | null;
  unreadByViewer: boolean;
  editedAt: Date | null;
  deletedAt: Date | null;
  pinnedByMe: boolean;
  createdAt: Date;
  pings: ResolvedPing[];
}

export async function loadConversationMessages(
  conversationId: string,
  viewerUserId: string,
): Promise<LoadedConversationMessage[]> {
  const [conversation, participants] = await Promise.all([
    prisma.conversation.findUnique({ where: { id: conversationId }, select: { kind: true } }),
    prisma.conversationParticipant.findMany({
      where: { conversationId },
      select: { userId: true, lastReadAt: true, joinedAt: true, leftAt: true },
    }),
  ]);

  const viewer = participants.find((participant) => participant.userId === viewerUserId);
  const windowed =
    conversation?.kind === ConversationKind.CLASS_GROUP ||
    conversation?.kind === ConversationKind.CUSTOM;
  if (windowed && !viewer) return [];

  const messages = await prisma.message.findMany({
    where: {
      conversationId,
      ...(windowed && viewer
        ? {
            createdAt: {
              gte: viewer.joinedAt,
              ...(viewer.leftAt ? { lte: viewer.leftAt } : {}),
            },
          }
        : {}),
    },
    orderBy: { createdAt: "asc" },
  });
  if (messages.length === 0) return [];

  const otherReadAts = participants
    .filter((p) => p.userId !== viewerUserId && p.lastReadAt)
    .map((p) => p.lastReadAt as Date);
  const readThreshold =
    otherReadAts.length > 0 ? new Date(Math.max(...otherReadAts.map((d) => d.getTime()))) : null;
  const viewerLastReadAt = participants.find((p) => p.userId === viewerUserId)?.lastReadAt ?? null;

  const messageIds = messages.map((m) => m.id);
  const [attachments, pins, references] = await Promise.all([
    attachmentsByOwner(AttachmentOwner.MESSAGE, messageIds),
    prisma.pin.findMany({
      where: { ownerType: PinOwner.MESSAGE, ownerId: { in: messageIds }, userId: viewerUserId },
      select: { ownerId: true },
    }),
    prisma.messageReference.findMany({
      where: { messageId: { in: messageIds }, refKind: MessageRefKind.APPROVAL_REQUEST },
      select: {
        messageId: true,
        approvalRequestId: true,
        approvalRequest: { select: { requestKind: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const pinnedIds = new Set(pins.map((p) => p.ownerId));

  const rawPings = new Map<string, { pingType: PingableKind; pingId: string }[]>();
  for (const reference of references) {
    if (!reference.approvalRequestId || !reference.approvalRequest) continue;
    const list = rawPings.get(reference.messageId) ?? [];
    list.push({
      pingType: reference.approvalRequest.requestKind as PingableKind,
      pingId: reference.approvalRequestId,
    });
    rawPings.set(reference.messageId, list);
  }
  const resolvedPings = await resolvePingsFor(
    messageIds.map((id) => ({ pings: rawPings.get(id) ?? [] })),
  );

  return messages.map((message) => ({
    id: message.id,
    senderId: message.senderId,
    body: message.body,
    system: message.kind === MessageKind.SYSTEM,
    attachments: attachments.get(message.id) ?? [],
    deliveredAt: message.createdAt,
    readAt:
      message.senderId === viewerUserId && readThreshold && readThreshold >= message.createdAt
        ? readThreshold
        : null,
    unreadByViewer:
      message.kind !== MessageKind.SYSTEM &&
      message.senderId !== viewerUserId &&
      (!viewerLastReadAt || message.createdAt > viewerLastReadAt),
    editedAt: message.editedAt,
    deletedAt: message.deletedAt,
    pinnedByMe: pinnedIds.has(message.id),
    createdAt: message.createdAt,
    pings: pingsForMessage({ pings: rawPings.get(message.id) ?? [] }, resolvedPings),
  }));
}

export async function findOrCreateConversation(params: {
  kind: ConversationKind;
  participants: { userId: string; role: ConversationRole }[];
  studentContextId?: string;
  createdById: string;
}): Promise<{ id: string }> {
  const existing = await prisma.conversation.findFirst({
    where: {
      kind: params.kind,
      studentContextId: params.studentContextId ?? null,
      AND: params.participants.map((p) => ({
        conversationParticipants: { some: { userId: p.userId } },
      })),
    },
    select: { id: true },
  });
  if (existing) return existing;

  return prisma.conversation.create({
    data: {
      kind: params.kind,
      studentContextId: params.studentContextId,
      createdById: params.createdById,
      conversationParticipants: {
        create: params.participants.map((p) => ({ userId: p.userId, participantRole: p.role })),
      },
    },
    select: { id: true },
  });
}

export async function markConversationRead(
  conversationId: string,
  userId: string,
  role: ConversationRole,
): Promise<void> {
  const latest = await prisma.message.findFirst({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!latest) return;

  await prisma.conversationParticipant.upsert({
    where: { conversationId_userId: { conversationId, userId } },
    create: {
      conversationId,
      userId,
      participantRole: role,
      lastReadMessageId: latest.id,
      lastReadAt: new Date(),
    },
    update: { lastReadMessageId: latest.id, lastReadAt: new Date() },
  });
}

export async function clearConversationRead(conversationId: string, userId: string): Promise<void> {
  await prisma.conversationParticipant.updateMany({
    where: { conversationId, userId },
    data: { lastReadMessageId: null, lastReadAt: null },
  });
}

export async function toggleConversationMute(
  conversationId: string,
  userId: string,
  role: ConversationRole,
): Promise<void> {
  const existing = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    select: { mutedAt: true },
  });
  if (!existing) {
    await prisma.conversationParticipant.create({
      data: { conversationId, userId, participantRole: role, mutedAt: new Date() },
    });
    return;
  }
  await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { mutedAt: existing.mutedAt ? null : new Date() },
  });
}

export async function getUnreadMessageCount(userId: string, isAdminRole: boolean): Promise<number> {
  const conversations = isAdminRole
    ? await prisma.conversation.findMany({
        where: { kind: ConversationKind.ADMIN_SUPPORT },
        select: {
          id: true,
          conversationParticipants: { where: { userId }, select: { lastReadAt: true } },
        },
      })
    : (
        await prisma.conversationParticipant.findMany({
          where: { userId },
          select: { conversationId: true, lastReadAt: true },
        })
      ).map((p) => ({ id: p.conversationId, conversationParticipants: [{ lastReadAt: p.lastReadAt }] }));

  const counts = await Promise.all(
    conversations.map(({ id, conversationParticipants }) => {
      const lastReadAt = conversationParticipants[0]?.lastReadAt ?? null;
      return prisma.message.count({
        where: {
          conversationId: id,
          senderId: { not: userId },
          ...(lastReadAt ? { createdAt: { gt: lastReadAt } } : {}),
        },
      });
    }),
  );
  return counts.reduce((a, b) => a + b, 0);
}
