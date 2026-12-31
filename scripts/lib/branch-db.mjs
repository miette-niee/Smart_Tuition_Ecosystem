import "./loadEnv.mjs";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { PrismaClient as ControlPlaneClient } from "../../node_modules/.prisma-control-plane/client/index.js";

const DEFAULT_BASE = process.argv[2] ?? "http://localhost:3100";
const SECRETS_DIR = path.join(process.cwd(), ".tenancy", "branch-secrets");
const BARE_HOSTS = new Set(["localhost", "127", "0"]);

function slugForBase(base) {
  return new URL(base).hostname.split(".")[0] ?? "";
}

async function branchForBase(base) {
  const slug = slugForBase(base);
  const control = new ControlPlaneClient();
  try {
    const named = await control.branch.findUnique({ where: { slug } });
    if (named) return named;
    if (!BARE_HOSTS.has(slug)) return null;
    return await control.branch.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });
  } finally {
    await control.$disconnect();
  }
}

async function readBranchSecret(slug) {
  try {
    return JSON.parse(await readFile(path.join(SECRETS_DIR, `${slug}.json`), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export function databaseLabel(url) {
  const parsed = new URL(url);
  return `${parsed.hostname}:${parsed.port || "5432"}${parsed.pathname}`;
}

export async function branchPrisma(base = DEFAULT_BASE) {
  const branch = await branchForBase(base).catch(() => null);
  const secret = branch ? await readBranchSecret(branch.slug) : null;
  const url = secret?.directUrl;

  if (!url) {
    const fallback = process.env.DATABASE_URL;
    return {
      prisma: new PrismaClient(),
      source: fallback ? `DATABASE_URL (${databaseLabel(fallback)})` : "DATABASE_URL",
    };
  }

  return {
    prisma: new PrismaClient({ datasources: { db: { url } } }),
    source: `branch "${branch.slug}" (${databaseLabel(url)})`,
  };
}
