import { vi } from "vitest";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined })),
  headers: vi.fn(async () => ({ get: () => null })),
}));

vi.mock("@/models/db/branchClientFactory", () => ({
  getBranchClient: vi.fn(async () => ({})),
}));

vi.mock("@/lib/tenancy/resolveBranchFromHost", () => ({
  resolveBranchFromHost: vi.fn(async () => ({
    branchId: "00000000-0000-7000-8000-0000000000b1",
    centreId: "00000000-0000-7000-8000-0000000000c1",
    slug: "test-branch",
  })),
}));

vi.mock("@/middleware/auth/accountState", () => ({
  isSessionCurrent: vi.fn(async () => true),
  readCredentialStamp: vi.fn(async () => "test-credential-stamp"),
}));

vi.mock("@/lib/tenancy/context", () => ({
  resolveActiveBranchContext: vi.fn(async () => ({
    branchId: "00000000-0000-7000-8000-0000000000b1",
    centreId: "00000000-0000-7000-8000-0000000000c1",
    client: {},
  })),
  setScriptBranchContext: vi.fn(),
}));

vi.mock("@/lib/tenancy/branchRunner", () => ({
  currentBranchOverride: vi.fn(() => null),
  forEachActiveBranch: vi.fn(async (work: () => Promise<unknown>) => {
    try {
      return [
        {
          slug: "test-branch",
          branchId: "00000000-0000-7000-8000-0000000000b1",
          ok: true,
          value: await work(),
        },
      ];
    } catch (error) {
      return [
        {
          slug: "test-branch",
          branchId: "00000000-0000-7000-8000-0000000000b1",
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        },
      ];
    }
  }),
}));
