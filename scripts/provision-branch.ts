import "./lib/loadEnv.mjs";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { NODE, binOf } from "./lib/localBin";
import { Client as PgClient } from "pg";
import { PrismaClient as ControlPlanePrismaClient } from "../node_modules/.prisma-control-plane/client";
import { writeBranchSecretFile } from "../src/lib/tenancy/fileSecretStore";
import { seedReferenceData } from "../prisma/seedReferenceData";

interface Args {
  centreSlug: string;
  centreName: string;
  branchSlug: string;
  branchName: string;
  adminEmail?: string;
  adminName?: string;
  clusterRef: string;
  region: string;
}

const SLUG_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i;

function parseArgs(): Args {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const i = args.indexOf(flag);
    return i === -1 ? undefined : args[i + 1];
  };

  const centreSlug = get("--centre");
  const branchSlug = get("--branch");
  if (!centreSlug || !branchSlug) {
    console.error(
      "Usage: npx tsx scripts/provision-branch.ts --centre <slug> --branch <slug> " +
        "[--centre-name \"...\"] [--branch-name \"...\"] [--admin-email <email>] " +
        "[--admin-name \"...\"] [--cluster-ref <ref>] [--region <region>]",
    );
    process.exit(1);
  }
  for (const [flag, value] of [["--centre", centreSlug], ["--branch", branchSlug]] as const) {
    if (!SLUG_PATTERN.test(value)) {
      console.error(
        `${flag} "${value}" isn't a valid slug — only letters, digits and hyphens, ` +
          "not starting or ending with a hyphen (it becomes part of a subdomain and a " +
          "Postgres identifier).",
      );
      process.exit(1);
    }
  }
  return {
    centreSlug,
    centreName: get("--centre-name") ?? centreSlug,
    branchSlug,
    branchName: get("--branch-name") ?? branchSlug,
    adminEmail: get("--admin-email"),
    adminName: get("--admin-name"),
    clusterRef: get("--cluster-ref") ?? "local-dev",
    region: get("--region") ?? "ap-southeast-1",
  };
}

function sqlIdentifierFromSlug(slug: string): string {
  return slug.replace(/-/g, "_");
}

function randomDbPassword(): string {
  return randomBytes(24).toString("base64url");
}

async function logStep(
  controlPlane: ControlPlanePrismaClient,
  branchId: string,
  step: string,
  fn: () => Promise<void>,
): Promise<void> {
  const run = await controlPlane.branchProvisioningRun.create({
    data: { branchId, step, status: "SUCCEEDED" },
  });
  try {
    await fn();
    await controlPlane.branchProvisioningRun.update({
      where: { id: run.id },
      data: { finishedAt: new Date() },
    });
    console.log(`  [ok] ${step}`);
  } catch (error) {
    await controlPlane.branchProvisioningRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        error: error instanceof Error ? error.message : String(error),
        finishedAt: new Date(),
      },
    });
    console.error(`  [FAILED] ${step}: ${error instanceof Error ? error.message : error}`);
    throw error;
  }
}

async function main() {
  const args = parseArgs();
  const controlPlane = new ControlPlanePrismaClient();

  const dbName = `branch_${sqlIdentifierFromSlug(args.branchSlug)}`;
  const roleName = `${dbName}_app`;
  const password = randomDbPassword();

  const adminUrl = process.env.CLUSTER_ADMIN_DATABASE_URL;
  if (!adminUrl) {
    throw new Error("CLUSTER_ADMIN_DATABASE_URL is not set — see .env's comment.");
  }

  console.log(`Provisioning branch "${args.branchSlug}" for centre "${args.centreSlug}"...`);

  try {
    const centre = await controlPlane.centre.upsert({
      where: { slug: args.centreSlug },
      update: {},
      create: { slug: args.centreSlug, name: args.centreName },
    });

    const branch = await controlPlane.branch.upsert({
      where: { slug: args.branchSlug },
      update: { centreId: centre.id, name: args.branchName, status: "PROVISIONING" },
      create: {
        centreId: centre.id,
        slug: args.branchSlug,
        name: args.branchName,
        status: "PROVISIONING",
        dbName,
        dbClusterRef: args.clusterRef,
        region: args.region,
        dbPooledSecretArn: `tuition/branches/${args.branchSlug}/pooled`,
        dbDirectSecretArn: `tuition/branches/${args.branchSlug}/direct`,
      },
    });

    await logStep(controlPlane, branch.id, "create_role", async () => {
      const admin = new PgClient({ connectionString: adminUrl });
      await admin.connect();
      try {
        const escaped = password.replace(/'/g, "''");
        const existing = await admin.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [roleName]);
        await admin.query(
          existing.rowCount
            ? `ALTER ROLE "${roleName}" WITH LOGIN PASSWORD '${escaped}'`
            : `CREATE ROLE "${roleName}" WITH LOGIN PASSWORD '${escaped}'`,
        );
      } finally {
        await admin.end();
      }
    });

    await logStep(controlPlane, branch.id, "create_database", async () => {
      const admin = new PgClient({ connectionString: adminUrl });
      await admin.connect();
      try {
        const existing = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [
          dbName,
        ]);
        if (!existing.rowCount) {
          await admin.query(`CREATE DATABASE "${dbName}" OWNER "${roleName}"`);
        }
        await admin.query(`REVOKE CONNECT ON DATABASE "${dbName}" FROM PUBLIC`);
        await admin.query(`GRANT CONNECT ON DATABASE "${dbName}" TO "${roleName}"`);
      } finally {
        await admin.end();
      }
    });

    const directUrl = new URL(adminUrl);
    directUrl.pathname = `/${dbName}`;
    directUrl.username = roleName;
    directUrl.password = password;
    const pooledUrl = new URL(directUrl.toString());

    await logStep(controlPlane, branch.id, "store_secrets", async () => {
      if ((process.env.TENANCY_SECRET_SOURCE ?? "file") === "aws") {
        const {
          SecretsManagerClient,
          CreateSecretCommand,
          PutSecretValueCommand,
          ResourceExistsException,
        } = await import("@aws-sdk/client-secrets-manager");
        const sm = new SecretsManagerClient({});
        const saveSecret = async (name: string, url: string) => {
          const SecretString = JSON.stringify({ url });
          try {
            await sm.send(new CreateSecretCommand({ Name: name, SecretString }));
          } catch (error) {
            if (!(error instanceof ResourceExistsException)) throw error;
            await sm.send(new PutSecretValueCommand({ SecretId: name, SecretString }));
          }
        };
        const pooledArn = `tuition/branches/${args.branchSlug}/pooled`;
        const directArn = `tuition/branches/${args.branchSlug}/direct`;
        await saveSecret(pooledArn, pooledUrl.toString());
        await saveSecret(directArn, directUrl.toString());
        await controlPlane.branch.update({
          where: { id: branch.id },
          data: { dbPooledSecretArn: pooledArn, dbDirectSecretArn: directArn },
        });
      } else {
        await writeBranchSecretFile(args.branchSlug, {
          pooledUrl: pooledUrl.toString(),
          directUrl: directUrl.toString(),
        });
      }
    });

    await logStep(controlPlane, branch.id, "migrate", async () => {
      execFileSync(
        NODE,
        [binOf("prisma"), "migrate", "deploy", "--schema=prisma/schema.prisma"],
        {
          env: {
            ...process.env,
            DATABASE_URL: directUrl.toString(),
            DIRECT_URL: directUrl.toString(),
          },
          stdio: "inherit",
        },
      );
    });

    await logStep(controlPlane, branch.id, "seed_reference_data", async () => {
      const { PrismaClient } = await import("@prisma/client");
      const branchClient = new PrismaClient({ datasources: { db: { url: directUrl.toString() } } });
      try {
        await seedReferenceData(branchClient);
      } finally {
        await branchClient.$disconnect();
      }
    });

    if (args.adminEmail) {
      await logStep(controlPlane, branch.id, "seed_first_admin", async () => {
        execFileSync(
          NODE,
          [
            binOf("tsx"),
            "scripts/seed-system-admin.ts",
            args.adminEmail!,
            args.adminName ?? "",
            "--branch",
            args.branchSlug,
          ],
          { stdio: "inherit" },
        );
      });
    }

    await logStep(controlPlane, branch.id, "activate", async () => {
      await controlPlane.branch.update({ where: { id: branch.id }, data: { status: "ACTIVE" } });
    });

    console.log(
      `\nBranch "${args.branchSlug}" is ACTIVE. Point a request's Host header at ` +
        `"${args.branchSlug}.<your-domain>" (or the local-dev hosts-file entry) to reach it.`,
    );
  } finally {
    await controlPlane.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
