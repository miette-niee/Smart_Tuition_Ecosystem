import { cache } from "react";
import { cookies } from "next/headers";
import { getToken } from "next-auth/jwt";
import { prisma } from "@/models/db/prisma";
import { credentialStamp, sameHash } from "./keyedHash";

const SECURE_COOKIE_PREFIX = "__Secure-authjs.session-token";

export async function readCredentialStamp(userId: string): Promise<string | null> {
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  return account ? credentialStamp(account.passwordHash) : null;
}

async function stampReissuedInThisRequest(userId: string): Promise<unknown> {
  const cookie = (await cookies()).toString();
  const token = await getToken({
    req: { headers: { cookie } },
    secret: process.env.AUTH_SECRET,
    secureCookie: cookie.includes(SECURE_COOKIE_PREFIX),
  });
  return token?.uid === userId ? token.credentialStamp : null;
}

export const isSessionCurrent = cache(
  async (userId: string, role: string, stamp: string | undefined): Promise<boolean> => {
    const account = await prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, deletedAt: true, role: true, passwordHash: true },
    });
    if (!account || account.status !== "ACTIVE" || account.deletedAt) return false;
    if (account.role !== role) return false;

    const expected = credentialStamp(account.passwordHash);
    if (sameHash(stamp, expected)) return true;
    return sameHash(await stampReissuedInThisRequest(userId), expected);
  },
);
