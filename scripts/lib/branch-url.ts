import { requireBranchUrl } from "./branchDatabase";

const LIBPQ_PARAMS = new Set(["sslmode", "sslrootcert"]);

async function main() {
  const { url } = await requireBranchUrl(process.argv[2]);
  const parsed = new URL(url);
  for (const name of [...parsed.searchParams.keys()]) {
    if (!LIBPQ_PARAMS.has(name)) parsed.searchParams.delete(name);
  }
  process.stdout.write(parsed.toString());
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
