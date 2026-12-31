import { AttachmentOwner, type Prisma } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { storeUpload } from "@/lib/uploads";

export type AttachStorageKind =
  | "homework"
  | "materials"
  | "comments"
  | "messages"
  | "mc"
  | "claims"
  | "reports"
  | "test-results";

export async function attachFile(input: {
  ownerType: AttachmentOwner;
  ownerId: string;
  kind: AttachStorageKind;
  file: File;
  uploadedById: string;
  title?: string | null;
  description?: string | null;
  sortOrder?: number;
}): Promise<{ id: string; url: string; fileName: string }> {
  const id = crypto.randomUUID();
  const stored = await storeUpload(input.kind, id, input.file);

  const row = await prisma.attachment.create({
    data: {
      id,
      ownerType: input.ownerType,
      ownerId: input.ownerId,
      title: input.title ?? null,
      description: input.description ?? null,
      url: stored.url,
      storageKey: stored.storageKey,
      fileName: stored.fileName,
      contentType: stored.contentType,
      sizeBytes: BigInt(stored.sizeBytes),
      sortOrder: input.sortOrder ?? 0,
      uploadedById: input.uploadedById,
    },
    select: { id: true, url: true, fileName: true },
  });

  return row;
}

export function attachmentsFor(
  ownerType: AttachmentOwner,
  ownerId: string,
): Prisma.PrismaPromise<
  { id: string; url: string; fileName: string; title: string | null }[]
> {
  return prisma.attachment.findMany({
    where: { ownerType, ownerId, deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { uploadedAt: "asc" }],
    select: { id: true, url: true, fileName: true, title: true },
  });
}

export async function attachmentsByOwner(
  ownerType: AttachmentOwner,
  ownerIds: string[],
): Promise<Map<string, { id: string; url: string; fileName: string; sizeBytes: number }[]>> {
  if (ownerIds.length === 0) return new Map();

  const rows = await prisma.attachment.findMany({
    where: { ownerType, ownerId: { in: ownerIds }, deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { uploadedAt: "asc" }],
    select: { id: true, ownerId: true, url: true, fileName: true, sizeBytes: true },
  });

  const byOwner = new Map<string, { id: string; url: string; fileName: string; sizeBytes: number }[]>();
  for (const row of rows) {
    const list = byOwner.get(row.ownerId) ?? [];
    list.push({ id: row.id, url: row.url, fileName: row.fileName, sizeBytes: Number(row.sizeBytes) });
    byOwner.set(row.ownerId, list);
  }
  return byOwner;
}

export async function detachFile(
  id: string,
  owner: { ownerType: AttachmentOwner; ownerId: string },
): Promise<void> {
  await prisma.attachment.updateMany({
    where: { id, ownerType: owner.ownerType, ownerId: owner.ownerId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}

export async function detachAllFor(
  ownerType: AttachmentOwner,
  ownerId: string,
  db: { attachment: Pick<typeof prisma.attachment, "updateMany"> } = prisma,
): Promise<void> {
  await db.attachment.updateMany({
    where: { ownerType, ownerId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}

export function countAttachments(
  ownerType: AttachmentOwner,
  ownerId: string,
): Prisma.PrismaPromise<number> {
  return prisma.attachment.count({
    where: { ownerType, ownerId, deletedAt: null },
  });
}
