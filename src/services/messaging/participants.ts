import { ConversationRole } from "@prisma/client";
import type { BranchTransactionClient } from "@/models/db/branchClientFactory";

export interface GroupParticipant {
  id: string;
  userId: string;
  leftAt: Date | null;
}

export interface Admissions {
  joined: string[];
  admit: (tx: BranchTransactionClient) => Promise<void>;
}

export function admissionsFor(
  conversationId: string,
  wanted: Iterable<string>,
  existing: GroupParticipant[],
  roleFor: (userId: string) => ConversationRole,
  now: Date,
): Admissions {
  const byUserId = new Map(
    existing.map((participant) => [participant.userId, participant]),
  );

  const newcomers: string[] = [];
  const returning: GroupParticipant[] = [];
  for (const userId of wanted) {
    const participant = byUserId.get(userId);
    if (!participant) newcomers.push(userId);
    else if (participant.leftAt) returning.push(participant);
  }

  return {
    joined: [...newcomers, ...returning.map((participant) => participant.userId)],
    admit: async (tx) => {
      await tx.conversationParticipant.createMany({
        data: newcomers.map((userId) => ({
          conversationId,
          userId,
          participantRole: roleFor(userId),
          joinedAt: now,
        })),
      });
      await tx.conversationParticipant.updateMany({
        where: { id: { in: returning.map((participant) => participant.id) } },
        data: { leftAt: null, joinedAt: now },
      });
    },
  };
}
