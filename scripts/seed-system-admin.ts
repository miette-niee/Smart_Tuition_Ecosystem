import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { type PrismaClient, Role } from "@prisma/client";
import { branchArg, requireBranch } from "./lib/branchDatabase";

let prisma: PrismaClient;

function generatePassword(): string {
  return randomBytes(12).toString("base64url");
}

async function main() {
  const args = process.argv.slice(2);
  const flag = args.indexOf("--branch");
  if (flag !== -1) args.splice(flag, 2);
  const email = args[0]?.toLowerCase().trim();
  const name = args[1]?.trim() || "System Admin";

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    console.error("Usage: npx tsx scripts/seed-system-admin.ts <email> [name] --branch <slug>");
    process.exitCode = 1;
    return;
  }

  const connection = await requireBranch(branchArg());
  prisma = connection.prisma;
  console.log(`Target: ${connection.source}.`);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.error(
      `An account already exists for ${email} (role: ${existing.role}, status: ${existing.status}). Not touching it.`,
    );
    process.exitCode = 1;
    return;
  }

  const password = generatePassword();
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      name,
      role: Role.SYSTEM_ADMIN,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      passwordHash,
    },
  });
  await prisma.employmentProfile.create({
    data: { userId: user.id, jobTitle: "System Administrator" },
  });

  console.log(`System Admin account created for ${email}.`);
  console.log(`Temporary password: ${password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma?.$disconnect());
