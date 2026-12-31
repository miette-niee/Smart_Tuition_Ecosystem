import { prisma } from "@/models/db/prisma";

const MAX_ROWS = 200;

export async function listErrorLogs() {
  return prisma.errorLog.findMany({
    orderBy: { createdAt: "desc" },
    take: MAX_ROWS,
  });
}
