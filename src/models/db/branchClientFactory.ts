import { PrismaClient } from "@prisma/client";
import { controlPlanePrisma } from "./controlPlanePrisma";
import { readBranchSecretFile } from "@/lib/tenancy/fileSecretStore";

type SecretArnField = "dbPooledSecretArn" | "dbDirectSecretArn";

async function resolveBranchConnectionUrl(
  branch: { slug: string; dbPooledSecretArn: string; dbDirectSecretArn: string },
  which: SecretArnField,
): Promise<string> {
  const source = process.env.TENANCY_SECRET_SOURCE ?? "file";

  if (source === "aws") {
    const { SecretsManagerClient, GetSecretValueCommand } = await import(
      "@aws-sdk/client-secrets-manager"
    );
    const client = new SecretsManagerClient({});
    const result = await client.send(
      new GetSecretValueCommand({ SecretId: branch[which] }),
    );
    if (!result.SecretString) {
      throw new Error(`Secret ${branch[which]} has no string value.`);
    }
    const { url } = JSON.parse(result.SecretString) as { url: string };
    return url;
  }

  const secret = await readBranchSecretFile(branch.slug);
  if (!secret) {
    throw new Error(
      `No local secret file for branch slug "${branch.slug}" — run ` +
        `scripts/provision-branch.ts for it first, or set TENANCY_SECRET_SOURCE=aws.`,
    );
  }
  return which === "dbPooledSecretArn" ? secret.pooledUrl : secret.directUrl;
}

function createBranchPrismaClient(url: string) {
  return new PrismaClient({
    datasources: { db: { url } },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    omit: { user: { passwordHash: true, totpSecret: true } },
  });
}

export type BranchPrismaClient = ReturnType<typeof createBranchPrismaClient>;

export type BranchTransactionClient = Omit<
  BranchPrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

interface CacheEntry {
  client: BranchPrismaClient;
  lastUsedAt: number;
  statusCheckedAt: number;
}

const globalForBranchClients = globalThis as unknown as {
  branchClientCache: Map<string, CacheEntry> | undefined;
};
const cache = globalForBranchClients.branchClientCache ?? new Map<string, CacheEntry>();
if (process.env.NODE_ENV !== "production") {
  globalForBranchClients.branchClientCache = cache;
}

const IDLE_EVICTION_MS = 15 * 60 * 1000;
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

const STATUS_REVALIDATE_MS = 60 * 1000;

function startEvictionSweep() {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [branchId, entry] of cache) {
      if (now - entry.lastUsedAt > IDLE_EVICTION_MS) {
        cache.delete(branchId);
        void entry.client.$disconnect();
      }
    }
  }, SWEEP_INTERVAL_MS);
  timer.unref?.();
}

const globalForSweep = globalThis as unknown as { branchClientSweepStarted: boolean | undefined };
if (!globalForSweep.branchClientSweepStarted) {
  startEvictionSweep();
  globalForSweep.branchClientSweepStarted = true;
}

export async function getBranchClient(branchId: string): Promise<BranchPrismaClient> {
  const now = Date.now();
  const cached = cache.get(branchId);
  if (cached && now - cached.statusCheckedAt < STATUS_REVALIDATE_MS) {
    cached.lastUsedAt = now;
    return cached.client;
  }

  const branch = await controlPlanePrisma.branch.findUnique({ where: { id: branchId } });
  if (!branch) {
    throw new Error(`No branch registered with id ${branchId}.`);
  }
  if (branch.status !== "ACTIVE") {
    if (cached) {
      cache.delete(branchId);
      void cached.client.$disconnect();
    }
    throw new Error(`Branch ${branchId} is ${branch.status}, not ACTIVE — refusing to connect.`);
  }

  if (cached) {
    cached.lastUsedAt = now;
    cached.statusCheckedAt = now;
    return cached.client;
  }

  const url = await resolveBranchConnectionUrl(branch, "dbPooledSecretArn");
  const client = createBranchPrismaClient(url);
  cache.set(branchId, { client, lastUsedAt: now, statusCheckedAt: now });
  return client;
}
