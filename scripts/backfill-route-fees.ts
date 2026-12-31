import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const routes = await prisma.transportRoute.findMany({
    orderBy: { name: "asc" },
  });

  let updated = 0;
  for (const [index, route] of routes.entries()) {
    if (Number(route.monthlyFee) > 0) continue;
    await prisma.transportRoute.update({
      where: { id: route.id },
      data: { monthlyFee: 80 + index * 20 },
    });
    updated++;
  }

  console.log(
    updated === 0
      ? "Nothing to backfill — every route already has a fee."
      : `Priced ${updated} of ${routes.length} routes.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
