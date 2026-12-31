import { resolveActiveBranchContext } from "@/lib/tenancy/context";
import type { BranchPrismaClient } from "@/models/db/branchClientFactory";

function createLazyPrismaProxy(path: readonly string[] = []): unknown {
  const target = function () {};
  return new Proxy(target, {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      return createLazyPrismaProxy([...path, prop]);
    },
    apply(_target, _thisArg, args) {
      if (path[path.length - 1] === "$transaction" && Array.isArray(args[0])) {
        throw new Error(
          "prisma.$transaction([...]) does not work here: each call in the array runs " +
            "immediately and returns a plain promise, not a Prisma promise, so the writes " +
            "escape the transaction. Use prisma.$transaction(async (tx) => { ... }) instead.",
        );
      }
      return (async () => {
        const { client } = await resolveActiveBranchContext();
        let parent: unknown = client;
        for (let i = 0; i < path.length - 1; i++) {
          parent = (parent as Record<string, unknown>)[path[i]];
        }
        const lastKey = path[path.length - 1];
        const fn = lastKey ? (parent as Record<string, unknown>)[lastKey] : undefined;
        if (typeof fn !== "function") {
          throw new Error(`prisma.${path.join(".")} is not callable.`);
        }
        return (fn as (...fnArgs: unknown[]) => unknown).apply(parent, args);
      })();
    },
  });
}

export const prisma: BranchPrismaClient = createLazyPrismaProxy() as BranchPrismaClient;
