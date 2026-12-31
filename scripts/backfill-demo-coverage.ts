import { PrismaClient } from "@prisma/client";
import { ensureDemoCoverage } from "../prisma/demo-coverage";

const prisma = new PrismaClient();

async function main() {
  const added = await ensureDemoCoverage(prisma);
  if (added.length === 0) {
    console.log("Nothing to add — every demo account already has coverage.");
    return;
  }
  for (const line of added) console.log(`  added ${line}`);
  console.log(`\n${added.length} record(s) added.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
