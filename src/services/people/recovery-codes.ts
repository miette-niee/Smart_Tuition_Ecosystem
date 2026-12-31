import { prisma } from "@/models/db/prisma";
import { matchRecoveryCode } from "@/middleware/auth/totp";

export async function storeRecoveryCodes(
  userId: string,
  hashes: string[],
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.userRecoveryCode.deleteMany({ where: { userId } });
    await tx.userRecoveryCode.createMany({
      data: hashes.map((codeHash) => ({ userId, codeHash })),
    });
  });
}

export async function clearRecoveryCodes(userId: string): Promise<void> {
  await prisma.userRecoveryCode.deleteMany({ where: { userId } });
}

export async function consumeRecoveryCode(
  userId: string,
  code: string,
  usedIp: string | null,
): Promise<{ remaining: number } | null> {
  const unused = await prisma.userRecoveryCode.findMany({
    where: { userId, usedAt: null },
    select: { id: true, codeHash: true },
  });

  const matchIndex = await matchRecoveryCode(
    code,
    unused.map((row) => row.codeHash),
  );
  if (matchIndex === null) return null;

  const spent = await prisma.userRecoveryCode.updateMany({
    where: { id: unused[matchIndex].id, usedAt: null },
    data: { usedAt: new Date(), usedIp },
  });
  if (spent.count === 0) return null;

  return { remaining: unused.length - 1 };
}
