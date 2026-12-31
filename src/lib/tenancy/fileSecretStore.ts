import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface BranchSecret {
  pooledUrl: string;
  directUrl: string;
}

const SECRETS_DIR = path.join(process.cwd(), ".tenancy", "branch-secrets");

function secretPath(slug: string): string {
  return path.join(SECRETS_DIR, `${slug}.json`);
}

export async function writeBranchSecretFile(slug: string, secret: BranchSecret): Promise<void> {
  await mkdir(SECRETS_DIR, { recursive: true, mode: 0o700 });
  await chmod(SECRETS_DIR, 0o700);
  await writeFile(secretPath(slug), JSON.stringify(secret, null, 2), { encoding: "utf8", mode: 0o600 });
}

export async function readBranchSecretFile(slug: string): Promise<BranchSecret | null> {
  try {
    const raw = await readFile(secretPath(slug), "utf8");
    return JSON.parse(raw) as BranchSecret;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
