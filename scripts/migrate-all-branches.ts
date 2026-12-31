import "./lib/loadEnv.mjs";
import { execFileSync } from "node:child_process";
import { NODE, binOf } from "./lib/localBin";
import { PrismaClient as ControlPlanePrismaClient } from "../node_modules/.prisma-control-plane/client";
import { branchDirectUrl } from "./lib/branchDatabase";

interface Args {
  dryRun: boolean;
  only: string[] | null;
  includeSuspended: boolean;
}

function parseArgs(): Args {
  const argv = process.argv.slice(2);
  const onlyIndex = argv.indexOf("--only");
  const only =
    onlyIndex === -1
      ? null
      : (argv[onlyIndex + 1] ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

  if (onlyIndex !== -1 && (!only || only.length === 0)) {
    console.error("--only needs a comma-separated list of branch slugs.");
    process.exit(1);
  }

  return {
    dryRun: argv.includes("--dry-run"),
    only,
    includeSuspended: argv.includes("--include-suspended"),
  };
}

function redactCredentials(text: string): string {
  return text.replace(/(postgres(?:ql)?:\/\/[^:@\s/]+):[^@\s]*@/gi, "$1:***@");
}

function runPrisma(command: string[], url: string): string {
  return execFileSync(NODE, [binOf("prisma"), ...command, "--schema=prisma/schema.prisma"], {
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function main() {
  const args = parseArgs();
  const controlPlane = new ControlPlanePrismaClient();

  try {
    const branches = await controlPlane.branch.findMany({
      where: {
        status: args.includeSuspended ? { in: ["ACTIVE", "SUSPENDED"] } : "ACTIVE",
        ...(args.only ? { slug: { in: args.only } } : {}),
      },
      orderBy: { slug: "asc" },
    });

    if (args.only) {
      const found = new Set(branches.map((b) => b.slug));
      const missing = args.only.filter((slug) => !found.has(slug));
      if (missing.length > 0) {
        console.error(
          `No such branch (or not in the selected statuses): ${missing.join(", ")}`,
        );
        process.exit(1);
      }
    }

    if (branches.length === 0) {
      console.log("No branches to migrate.");
      return;
    }

    console.log(
      `${args.dryRun ? "Checking" : "Migrating"} ${branches.length} branch database(s).\n`,
    );

    let failed = 0;
    for (const branch of branches) {
      process.stdout.write(`  ${branch.slug.padEnd(28)}`);
      try {
        const url = await branchDirectUrl(branch);

        if (args.dryRun) {
          try {
            runPrisma(["migrate", "status"], url);
            console.log("up to date");
          } catch (error) {
            const output = String(
              (error as { stdout?: Buffer | string }).stdout ?? "",
            );
            const names = output
              .split("\n")
              .map((line) => line.trim())
              .filter((line) => /^\d{14}_[a-z0-9_]+$/i.test(line));
            console.log(
              names.length > 0
                ? `${names.length} pending: ${names.join(", ")}`
                : `pending\n${redactCredentials(output).trim()}`,
            );
          }
          continue;
        }

        const output = runPrisma(["migrate", "deploy"], url);
        const applied = output.match(/The following migration\(s\) have been applied/)
          ? output.split("\n").filter((line) => /└─\s+\d+_\S+\/\s*$/.test(line)).length
          : 0;

        await controlPlane.branchMigrationRun.create({
          data: {
            branchId: branch.id,
            migrationName: applied > 0 ? `deploy (+${applied})` : "deploy (no-op)",
            status: "SUCCEEDED",
          },
        });
        console.log(applied > 0 ? `applied ${applied}` : "already up to date");
      } catch (error) {
        failed++;
        const message = redactCredentials(
          error instanceof Error
            ? `${error.message}\n${String((error as { stderr?: Buffer | string }).stderr ?? "")}`.trim()
            : String(error),
        );
        await controlPlane.branchMigrationRun
          .create({
            data: {
              branchId: branch.id,
              migrationName: "deploy",
              status: "FAILED",
              error: message.slice(0, 4000),
            },
          })
          .catch(() => {
          });
        console.log("FAILED");
        console.error(`      ${message.split("\n").slice(0, 4).join("\n      ")}`);
      }
    }

    console.log(
      `\n${branches.length - failed}/${branches.length} branch database(s) ` +
        `${args.dryRun ? "checked" : "migrated"}.`,
    );
    if (failed > 0) process.exitCode = 1;
  } finally {
    await controlPlane.$disconnect();
  }
}

main().catch((error) => {
  console.error(redactCredentials(error instanceof Error ? error.stack ?? error.message : String(error)));
  process.exit(1);
});
