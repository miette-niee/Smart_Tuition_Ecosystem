import { headers } from "next/headers";
import { prisma } from "@/models/db/prisma";

const WINDOW_MS = 15 * 60 * 1000;

export async function clientIp(): Promise<string> {
  const list = await headers();
  const hops = list.get("x-forwarded-for")?.split(",") ?? [];
  return hops[hops.length - 1]?.trim() || "unknown";
}

export async function isRateLimited(identifier: string, maxAttempts: number): Promise<boolean> {
  const since = new Date(Date.now() - WINDOW_MS);
  const count = await prisma.loginAttempt.count({
    where: { identifier, attemptedAt: { gte: since } },
  });
  return count >= maxAttempts;
}

export async function recordAttempt(identifier: string): Promise<void> {
  const since = new Date(Date.now() - WINDOW_MS);
  await prisma.$transaction(async (tx) => {
    await tx.loginAttempt.deleteMany({ where: { identifier, attemptedAt: { lt: since } } });
    await tx.loginAttempt.create({ data: { identifier } });
  });
}
