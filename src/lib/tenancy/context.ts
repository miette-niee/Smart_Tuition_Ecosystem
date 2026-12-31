import { cache } from "react";
import NextAuth from "next-auth";
import { authConfig } from "@/middleware/auth/config";
import { getBranchClient } from "@/models/db/branchClientFactory";
import { resolveBranchFromHost } from "@/lib/tenancy/resolveBranchFromHost";
import { currentBranchOverride } from "@/lib/tenancy/branchRunner";
import type { BranchPrismaClient } from "@/models/db/branchClientFactory";

const { auth } = NextAuth(authConfig);

export interface BranchContext {
  branchId: string;
  centreId: string;
  client: BranchPrismaClient;
}

let scriptBranchContext: BranchContext | null = null;
export function setScriptBranchContext(context: BranchContext): void {
  if (process.env.NEXT_RUNTIME) {
    throw new Error(
      "setScriptBranchContext() was called inside the running Next.js server " +
        "(process.env.NEXT_RUNTIME is set) — this is a standalone-script-only " +
        "escape hatch. Calling it here would silently misroute every other " +
        "branch's concurrent requests to this branch's database.",
    );
  }
  scriptBranchContext = context;
}

const resolveBranchContextFromRequest = cache(async (): Promise<BranchContext> => {
  const session = await auth();
  if (session?.user?.branchId) {
    const client = await getBranchClient(session.user.branchId);
    return { branchId: session.user.branchId, centreId: session.user.centreId, client };
  }

  const { branchId, centreId } = await resolveBranchFromHost();
  const client = await getBranchClient(branchId);
  return { branchId, centreId, client };
});

export async function resolveActiveBranchContext(): Promise<BranchContext> {
  const override = currentBranchOverride();
  if (override) return override;

  if (scriptBranchContext) return scriptBranchContext;

  return resolveBranchContextFromRequest();
}
