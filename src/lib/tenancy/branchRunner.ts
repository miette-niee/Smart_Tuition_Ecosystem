import { AsyncLocalStorage } from "node:async_hooks";
import { controlPlanePrisma } from "@/models/db/controlPlanePrisma";
import { getBranchClient } from "@/models/db/branchClientFactory";
import type { BranchContext } from "@/lib/tenancy/context";

const branchOverride = new AsyncLocalStorage<BranchContext>();

export function currentBranchOverride(): BranchContext | null {
  return branchOverride.getStore() ?? null;
}

export interface BranchRunResult<T> {
  slug: string;
  branchId: string;
  ok: boolean;
  value?: T;
  error?: string;
}

export async function forEachActiveBranch<T>(
  work: (context: BranchContext) => Promise<T>,
): Promise<BranchRunResult<T>[]> {
  const branches = await controlPlanePrisma.branch.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, slug: true, centreId: true },
    orderBy: { slug: "asc" },
  });

  const results: BranchRunResult<T>[] = [];
  for (const branch of branches) {
    try {
      const client = await getBranchClient(branch.id);
      const context: BranchContext = {
        branchId: branch.id,
        centreId: branch.centreId,
        client,
      };
      const value = await branchOverride.run(context, () => work(context));
      results.push({ slug: branch.slug, branchId: branch.id, ok: true, value });
    } catch (error) {
      results.push({
        slug: branch.slug,
        branchId: branch.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return results;
}
