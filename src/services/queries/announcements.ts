import { PinOwner, type Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  asAnnounceToneCode,
  type AudienceCode,
} from "@/services/content/resolve";

function audienceFor(role: Role): AudienceCode {
  return role as unknown as AudienceCode;
}

export async function listAnnouncementsFor(
  role: Role,
  userId: string,
  limit = 20,
) {
  const now = new Date();

  const rows = await prisma.announcement.findMany({
    where: {
      deletedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      audiences: {
        some: { audience: { code: { in: ["ALL", audienceFor(role)] } } },
      },
    },
    select: {
      id: true,
      title: true,
      body: true,
      tone: { select: { code: true } },
      isPinned: true,
      createdAt: true,
      expiresAt: true,
      postedBy: { select: { name: true } },
      reads: { where: { userId }, select: { readAt: true } },
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: limit,
  });

  const pinnedIds = new Set(
    (
      await prisma.pin.findMany({
        where: {
          userId,
          ownerType: PinOwner.ANNOUNCEMENT,
          ownerId: { in: rows.map((row) => row.id) },
        },
        select: { ownerId: true },
      })
    ).map((pin) => pin.ownerId),
  );

  const mapped = rows.map((row) => {
    const mine = row.reads[0];
    return {
      id: row.id,
      title: row.title,
      body: row.body,
      tone: asAnnounceToneCode(row.tone?.code ?? "INFO"),
      isPinned: row.isPinned,
      pinnedByMe: pinnedIds.has(row.id),
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      postedBy: row.postedBy.name,
      unread: !mine?.readAt,
    };
  });

  return mapped.sort((a, b) => Number(b.pinnedByMe) - Number(a.pinnedByMe));
}

export type AnnouncementRow = Awaited<
  ReturnType<typeof listAnnouncementsFor>
>[number];

export async function listAllAnnouncements() {
  const rows = await prisma.announcement.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      title: true,
      body: true,
      tone: { select: { code: true } },
      audiences: { select: { audience: { select: { code: true } } } },
      isPinned: true,
      expiresAt: true,
      createdAt: true,
      postedBy: { select: { name: true } },
      _count: { select: { reads: true } },
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
  });

  return rows.map((row) => ({
    ...row,
    tone: asAnnounceToneCode(row.tone?.code ?? "INFO"),
    audiences: row.audiences.map(
      (link) => link.audience.code as AudienceCode,
    ),
  }));
}

export async function countAudience(audiences: AudienceCode[]) {
  const roles = audiences.includes("ALL")
    ? undefined
    : (audiences as unknown as Role[]);

  return prisma.user.count({
    where: {
      deletedAt: null,
      status: "ACTIVE",
      ...(roles ? { role: { in: roles } } : {}),
    },
  });
}
