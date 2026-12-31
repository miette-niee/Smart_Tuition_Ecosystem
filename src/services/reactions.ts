import { prisma } from "@/models/db/prisma";
import type { ReactionOwner } from "@prisma/client";

export { REACTION_EMOJI } from "./reactionEmoji";

export async function toggleReaction(
  ownerType: ReactionOwner,
  ownerId: string,
  userId: string,
  emoji: string,
): Promise<void> {
  const existing = await prisma.reaction.findFirst({
    where: { ownerType, ownerId, userId },
    select: { id: true, emoji: true },
  });

  if (existing?.emoji === emoji) {
    await prisma.reaction.delete({ where: { id: existing.id } });
    return;
  }

  await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.reaction.delete({ where: { id: existing.id } });
    }
    await tx.reaction.create({ data: { ownerType, ownerId, userId, emoji } });
  });
}

export function tallyReactions(
  reactions: { emoji: string; userId: string }[],
  viewerUserId: string,
) {
  const tally = new Map<string, number>();
  let mine: string | null = null;
  for (const reaction of reactions) {
    tally.set(reaction.emoji, (tally.get(reaction.emoji) ?? 0) + 1);
    if (reaction.userId === viewerUserId) mine = reaction.emoji;
  }
  return {
    reactionTally: [...tally.entries()].map(([emoji, count]) => ({ emoji, count })),
    myReaction: mine,
  };
}
