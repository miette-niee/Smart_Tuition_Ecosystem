import { MuteScope } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { AuthorizationError } from "@/middleware/auth/guards";

export interface ActiveMute {
  id: string;
  scope: MuteScope;
  expiresAt: Date | null;
}

export async function activeMuteFor(studentUserId: string, tutorUserId?: string): Promise<ActiveMute | null> {
  const now = new Date();
  const notExpired = { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
  const scopeMatch = tutorUserId
    ? { OR: [{ scope: MuteScope.GLOBAL }, { scope: MuteScope.TUTOR, tutorId: tutorUserId }] }
    : { scope: MuteScope.GLOBAL };

  return prisma.studentMute.findFirst({
    where: { studentId: studentUserId, AND: [notExpired, scopeMatch] },
    orderBy: { createdAt: "desc" },
    select: { id: true, scope: true, expiresAt: true },
  });
}

export interface StudentMuteRow {
  id: string;
  scope: MuteScope;
  tutorId: string | null;
  tutorName: string | null;
  expiresAt: Date | null;
  mutedByName: string;
  createdAt: Date;
}

export async function activeMutesForDisplay(studentUserId: string): Promise<StudentMuteRow[]> {
  const now = new Date();
  const mutes = await prisma.studentMute.findMany({
    where: { studentId: studentUserId, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      scope: true,
      tutorId: true,
      expiresAt: true,
      createdAt: true,
      systemReason: true,
      tutor: { select: { name: true } },
      mutedBy: { select: { name: true } },
    },
  });
  return mutes.map((mute) => ({
    id: mute.id,
    scope: mute.scope,
    tutorId: mute.tutorId,
    tutorName: mute.tutor?.name ?? null,
    expiresAt: mute.expiresAt,
    mutedByName: mute.mutedBy?.name ?? mute.systemReason ?? "Automatic moderation",
    createdAt: mute.createdAt,
  }));
}

export async function assertNotMuted(studentUserId: string, tutorUserId?: string): Promise<void> {
  const mute = await activeMuteFor(studentUserId, tutorUserId);
  if (!mute) return;
  throw new AuthorizationError(
    mute.scope === MuteScope.GLOBAL
      ? "You have been muted and cannot send messages right now."
      : "This tutor has muted you and you cannot message them right now.",
  );
}
