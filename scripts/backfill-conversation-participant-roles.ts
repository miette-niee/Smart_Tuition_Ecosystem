import { PrismaClient } from "@prisma/client";
import { conversationRoleFor } from "../src/services/conversations";

const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.conversationParticipant.findMany({
    where: { participantRole: null },
    select: { id: true, user: { select: { role: true } } },
  });

  if (rows.length === 0) {
    console.log("Nothing to backfill — every participant row already has a role.");
    return;
  }

  for (const row of rows) {
    await prisma.conversationParticipant.update({
      where: { id: row.id },
      data: { participantRole: conversationRoleFor(row.user.role) },
    });
  }

  console.log(`Backfilled participant_role on ${rows.length} row(s).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
