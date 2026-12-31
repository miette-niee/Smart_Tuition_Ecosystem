import { prisma } from "@/models/db/prisma";
import type { Role } from "@prisma/client";
import { MFA_REQUIRED_ROLES } from "./totp";

export async function verifyOAuthSignIn(
  email: string | null | undefined,
  provider: string,
  branch: { branchId: string; centreId: string },
): Promise<{ id: string; role: Role; name: string; branchId: string; centreId: string } | null> {
  if (!email) return null;

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, role: true, name: true, status: true, deletedAt: true },
  });
  if (!user || user.status !== "ACTIVE" || user.deletedAt) return null;

  if (provider === "microsoft-entra-id" && !MFA_REQUIRED_ROLES.includes(user.role)) {
    return null;
  }

  return { id: user.id, role: user.role, name: user.name, branchId: branch.branchId, centreId: branch.centreId };
}
