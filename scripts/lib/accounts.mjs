import { Role } from "@prisma/client";
import { branchPrisma } from "./branch-db.mjs";
import { appRoutes, pageRoutes, routesUnder } from "./manifest.mjs";

export const PROBE_PASSWORD = process.env.PROBE_PASSWORD ?? "password123";

function prefixWithRoutes(role, routes) {
  const segments = role.toLowerCase().split("_");
  for (let i = 0; i < segments.length; i++) {
    const prefix = `/${segments.slice(i).join("_")}`;
    if (routesUnder(routes, prefix).length > 0) return prefix;
  }
  return null;
}

function overrideFor(role) {
  return process.env[`PROBE_${role}_EMAIL`];
}

async function accountFor(prisma, role) {
  const email = overrideFor(role);
  if (email) return prisma.user.findUnique({ where: { email }, select: { email: true, name: true } });
  return prisma.user.findFirst({
    where: { role, status: "ACTIVE", deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { email: true, name: true },
  });
}

export async function probeAccounts(base, { dynamic = false } = {}) {
  const { prisma, source } = await branchPrisma(base);
  const routes = pageRoutes(await appRoutes(), { dynamic });

  const accounts = [];
  for (const role of Object.values(Role)) {
    const prefix = prefixWithRoutes(role, routes);
    if (!prefix) continue;
    const owned = routesUnder(routes, prefix);

    const user = await accountFor(prisma, role);
    if (!user) {
      console.log(`  no ACTIVE ${role} in the database — its ${owned.length} routes go unchecked`);
      continue;
    }

    accounts.push({ role: role.toLowerCase(), email: user.email, name: user.name, prefix, routes: owned });
  }

  return { accounts, allRoutes: routes, prisma, source };
}

export function describeAccounts(source, accounts) {
  console.log(`fixtures from ${source}`);
  for (const { role, email, routes } of accounts) {
    console.log(`  ${role.padEnd(8)} ${email.padEnd(32)} ${routes.length} routes`);
  }
}
