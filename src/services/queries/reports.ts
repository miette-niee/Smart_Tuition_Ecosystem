import { AttachmentOwner } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { attachmentsByOwner } from "@/services/files/attachments";

export async function listAppReports() {
  const rows = await prisma.appReport.findMany({
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  const files = await attachmentsByOwner(
    AttachmentOwner.APP_REPORT,
    rows.map((row) => row.id),
  );

  return rows.map((row) => ({
    id: row.id,
    userName: row.user.name,
    role: row.role,
    category: row.category,
    description: row.description,
    attachmentUrl: files.get(row.id)?.[0]?.url ?? null,
    createdAt: row.createdAt,
  }));
}
