import bcrypt from "bcryptjs";
import { prisma } from "@/models/db/prisma";
import { credentialsSchema } from "@/models/validation/auth";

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
  if (!user) return null;

  if (user.status !== "ACTIVE") return null;

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    branchId: branch.branchId,
    centreId: branch.centreId,
  };
}
