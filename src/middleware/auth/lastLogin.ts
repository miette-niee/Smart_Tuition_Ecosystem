import { prisma } from "@/models/db/prisma";

export async function recordLastLogin(userId: string): Promise<void> {
  try {
    await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  } catch (error) {
    console.error("Could not record the last sign-in time:", error);
  }
}
