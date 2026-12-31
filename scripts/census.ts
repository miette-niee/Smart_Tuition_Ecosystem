import { connectToBranch } from "./lib/branchDatabase";

let disconnect: (() => Promise<void>) | undefined;

async function main() {
  const { prisma, source } = await connectToBranch();
  disconnect = () => prisma.$disconnect();
  console.log(`Counting rows in ${source}.`);

  const models = Object.keys(prisma).filter(
    (key) =>
      !key.startsWith("_") &&
      !key.startsWith("$") &&
      typeof (prisma as never as Record<string, { count?: unknown }>)[key]
        ?.count === "function",
  );

  const counts: { model: string; rows: number }[] = [];
  for (const model of models) {
    const delegate = (prisma as never as Record<string, { count: () => Promise<number> }>)[
      model
    ];
    counts.push({ model, rows: await delegate.count() });
  }

  counts.sort((a, b) => a.rows - b.rows || a.model.localeCompare(b.model));

  const width = Math.max(...counts.map((c) => c.model.length));
  for (const { model, rows } of counts) {
    console.log(
      `${rows === 0 ? "EMPTY" : "     "} ${model.padEnd(width)}  ${String(rows).padStart(5)}`,
    );
  }

  const empty = counts.filter((c) => c.rows === 0);
  console.log(
    `\n${counts.length} tables, ${empty.length} empty${
      empty.length ? `: ${empty.map((c) => c.model).join(", ")}` : ""
    }`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => disconnect?.());
