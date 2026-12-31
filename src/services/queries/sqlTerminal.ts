import { prisma } from "@/models/db/prisma";

const MAX_ROWS = 50;

export async function listRecentSqlQueries() {
  return prisma.sqlTerminalQuery.findMany({
    orderBy: { createdAt: "desc" },
    take: MAX_ROWS,
  });
}
