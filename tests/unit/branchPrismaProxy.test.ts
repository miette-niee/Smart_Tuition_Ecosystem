import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/models/db/prisma";
import { resolveActiveBranchContext } from "@/lib/tenancy/context";

type Context = Awaited<ReturnType<typeof resolveActiveBranchContext>>;

function contextWith(client: unknown): Context {
  return {
    branchId: "00000000-0000-7000-8000-0000000000b1",
    centreId: "00000000-0000-7000-8000-0000000000c1",
    client,
  } as Context;
}

describe("branch prisma proxy", () => {
  it("refuses the array form of $transaction", () => {
    expect(() => (prisma.$transaction as (arg: unknown) => unknown)([])).toThrow(
      /does not work here/,
    );
  });

  it("names the callback form in the refusal", () => {
    expect(() => (prisma.$transaction as (arg: unknown) => unknown)([])).toThrow(
      /prisma\.\$transaction\(async \(tx\) => \{ \.\.\. \}\)/,
    );
  });

  it("hands the callback form to the branch client", async () => {
    const transaction = vi.fn(async (run: (tx: unknown) => Promise<unknown>) =>
      run({ marker: "tx" }),
    );
    vi.mocked(resolveActiveBranchContext).mockResolvedValueOnce(
      contextWith({ $transaction: transaction }),
    );

    const seen = await (
      prisma.$transaction as (run: (tx: unknown) => Promise<unknown>) => Promise<unknown>
    )(async (tx) => tx);

    expect(transaction).toHaveBeenCalledOnce();
    expect(seen).toEqual({ marker: "tx" });
  });
});
