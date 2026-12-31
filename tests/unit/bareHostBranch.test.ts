import { describe, expect, it, vi, beforeEach } from "vitest";

vi.unmock("@/lib/tenancy/resolveBranchFromHost");

const findUnique = vi.fn();
const findFirst = vi.fn();

vi.mock("@/models/db/controlPlanePrisma", () => ({
  controlPlanePrisma: { branch: { findUnique: (...a: unknown[]) => findUnique(...a), findFirst: (...a: unknown[]) => findFirst(...a) } },
}));

const host = { value: "localhost:3000" };
vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => host.value }),
}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return { ...actual, cache: <T,>(fn: T) => fn };
});

const BRANCH = { id: "b1", centreId: "c1", slug: "brightpath-kl", status: "ACTIVE" };

describe("resolveBranchFromHost bare-host fallback", () => {
  beforeEach(() => {
    findUnique.mockReset();
    findFirst.mockReset();
    host.value = "localhost:3000";
    vi.resetModules();
  });

  it("falls back to the first active branch on a bare host outside production", async () => {
    findUnique.mockResolvedValue(null);
    findFirst.mockResolvedValue(BRANCH);
    const { resolveBranchFromHost } = await import("@/lib/tenancy/resolveBranchFromHost");
    await expect(resolveBranchFromHost()).resolves.toMatchObject({ slug: "brightpath-kl" });
  });

  it("never falls back in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    findUnique.mockResolvedValue(null);
    findFirst.mockResolvedValue(BRANCH);
    const { resolveBranchFromHost, UnknownBranchError } = await import(
      "@/lib/tenancy/resolveBranchFromHost"
    );
    await expect(resolveBranchFromHost()).rejects.toBeInstanceOf(UnknownBranchError);
    expect(findFirst).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("never falls back for an unknown named subdomain", async () => {
    host.value = "nope.localhost:3000";
    findUnique.mockResolvedValue(null);
    findFirst.mockResolvedValue(BRANCH);
    const { resolveBranchFromHost, UnknownBranchError } = await import(
      "@/lib/tenancy/resolveBranchFromHost"
    );
    await expect(resolveBranchFromHost()).rejects.toBeInstanceOf(UnknownBranchError);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
