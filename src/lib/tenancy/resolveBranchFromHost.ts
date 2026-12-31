import { cache } from "react";
import { headers } from "next/headers";
import { controlPlanePrisma } from "@/models/db/controlPlanePrisma";

export class UnknownBranchError extends Error {
  constructor(hostname: string) {
    super(`No active branch for host "${hostname}".`);
    this.name = "UnknownBranchError";
  }
}

function extractSlugFromHost(host: string): string {
  const hostname = host.split(":")[0] ?? "";
  return hostname.split(".")[0] ?? "";
}

async function onlyBranchForBareHost(slug: string) {
  if (process.env.NODE_ENV === "production") return null;
  if (slug !== "localhost" && slug !== "127" && slug !== "0") return null;
  return controlPlanePrisma.branch.findFirst({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
  });
}

export const resolveBranchFromHost = cache(async (): Promise<{
  branchId: string;
  centreId: string;
  slug: string;
}> => {
  const list = await headers();
  const host = list.get("host") ?? "";
  const slug = extractSlugFromHost(host);
  if (!slug) throw new UnknownBranchError(host);

  const branch =
    (await controlPlanePrisma.branch.findUnique({ where: { slug } })) ??
    (await onlyBranchForBareHost(slug));
  if (!branch || branch.status !== "ACTIVE") {
    throw new UnknownBranchError(host);
  }
  return { branchId: branch.id, centreId: branch.centreId, slug: branch.slug };
});
