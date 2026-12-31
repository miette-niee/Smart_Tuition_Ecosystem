import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { auth } = await import("@/middleware/auth/auth");
const { resolveBranchFromHost } = await import("@/lib/tenancy/resolveBranchFromHost");
const { getSessionUser } = await import("@/middleware/auth/guards");

const THIS_BRANCH = "00000000-0000-7000-8000-0000000000b1";
const ANOTHER_BRANCH = "00000000-0000-7000-8000-0000000000b2";

function signedInAt(branchId: string) {
  return { user: { ...sessionUser("TUTOR"), branchId } } as never;
}

function resolvesTo(branchId: string) {
  vi.mocked(resolveBranchFromHost).mockResolvedValue({
    branchId,
    centreId: "00000000-0000-7000-8000-0000000000c1",
    slug: "test-branch",
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  resolvesTo(THIS_BRANCH);
});

describe("branch scoping of a session", () => {
  it("serves a session whose branch matches the host", async () => {
    vi.mocked(auth).mockResolvedValue(signedInAt(THIS_BRANCH));

    const user = await getSessionUser();

    expect(user?.branchId).toBe(THIS_BRANCH);
  });

  it("signs out a session belonging to a different branch", async () => {
    vi.mocked(auth).mockResolvedValue(signedInAt(ANOTHER_BRANCH));

    await expect(getSessionUser()).rejects.toThrow(
      "NEXT_REDIRECT:/api/auth/branch-mismatch-signout",
    );
  });

  it("does not sign anyone out when the branch simply cannot be resolved", async () => {
    vi.mocked(auth).mockResolvedValue(signedInAt(THIS_BRANCH));
    vi.mocked(resolveBranchFromHost).mockRejectedValue(new Error("control plane unreachable"));

    await expect(getSessionUser()).rejects.toThrow("control plane unreachable");
  });

  it("returns nothing, rather than redirecting, when there is no session at all", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    await expect(getSessionUser()).resolves.toBeNull();
  });
});
