import "./loadEnv.mjs";
import { PrismaClient } from "@prisma/client";
import { PrismaClient as ControlPlanePrismaClient } from "../../node_modules/.prisma-control-plane/client";
import { readBranchSecretFile } from "../../src/lib/tenancy/fileSecretStore";

interface BranchRef {
  slug: string;
  dbDirectSecretArn: string;
}

export async function branchDirectUrl(branch: BranchRef): Promise<string> {
  if ((process.env.TENANCY_SECRET_SOURCE ?? "file") === "aws") {
    const { SecretsManagerClient, GetSecretValueCommand } = await import(
      "@aws-sdk/client-secrets-manager"
    );
    const sm = new SecretsManagerClient({});
    const result = await sm.send(new GetSecretValueCommand({ SecretId: branch.dbDirectSecretArn }));
    if (!result.SecretString) {
      throw new Error(`Secret ${branch.dbDirectSecretArn} has no string value.`);
    }
    return (JSON.parse(result.SecretString) as { url: string }).url;
  }

  const secret = await readBranchSecretFile(branch.slug);
  if (!secret) {
    throw new Error(
      `No local secret file for branch "${branch.slug}" — provision it first, ` +
        "or set TENANCY_SECRET_SOURCE=aws.",
    );
  }
  return secret.directUrl;
}

async function resolveBranch(slug?: string) {
  const controlPlane = new ControlPlanePrismaClient();
  try {
    return slug
      ? await controlPlane.branch.findUnique({ where: { slug } })
      : await controlPlane.branch.findFirst({
          where: { status: "ACTIVE" },
          orderBy: { createdAt: "asc" },
        });
  } finally {
    await controlPlane.$disconnect();
  }
}

function databaseLabel(url: string): string {
  const parsed = new URL(url);
  return `${parsed.hostname}:${parsed.port || "5432"}${parsed.pathname}`;
}

export async function connectToBranch(slug?: string): Promise<{ prisma: PrismaClient; source: string }> {
  const branch = await resolveBranch(slug).catch(() => null);
  if (!branch) {
    return { prisma: new PrismaClient(), source: "DATABASE_URL — no branch found in the control plane" };
  }
  const url = await branchDirectUrl(branch);
  return {
    prisma: new PrismaClient({ datasources: { db: { url } } }),
    source: `branch "${branch.slug}" (${databaseLabel(url)})`,
  };
}
