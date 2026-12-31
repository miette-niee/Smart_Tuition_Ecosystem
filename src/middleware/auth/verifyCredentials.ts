import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/models/db/prisma";
import { credentialsSchema } from "@/models/validation/auth";
import { credentialStamp } from "./keyedHash";

const UNMATCHABLE_HASH = bcrypt.hashSync(randomBytes(32).toString("hex"), 10);

export async function verifyCredentials(
  rawCredentials: unknown,
  branch: { branchId: string; centreId: string },
) {
  const parsed = credentialsSchema.safeParse(rawCredentials);
  if (!parsed.success) return null;

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    omit: { passwordHash: false },
  });
  const account = user && user.status === "ACTIVE" && !user.deletedAt ? user : null;

  const valid = await bcrypt.compare(
    parsed.data.password,
    account?.passwordHash ?? UNMATCHABLE_HASH,
  );
  if (!account || !valid) return null;

  return {
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    mustChangePassword: account.mustChangePassword,
    credentialStamp: credentialStamp(account.passwordHash),
    branchId: branch.branchId,
    centreId: branch.centreId,
  };
}
