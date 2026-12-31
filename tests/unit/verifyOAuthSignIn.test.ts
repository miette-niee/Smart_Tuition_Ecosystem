import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { verifyOAuthSignIn } = await import("@/middleware/auth/verifyOAuthSignIn");

const db = asMock(prisma);

function dbUser(overrides: Partial<{ role: string; status: string }> = {}) {
  return {
    id: "00000000-0000-7000-8000-000000000001",
    name: "Ahmad Abdullah",
    role: "STUDENT",
    status: "ACTIVE",
    ...overrides,
  };
}

const TEST_BRANCH = {
  branchId: "00000000-0000-7000-8000-0000000000b1",
  centreId: "00000000-0000-7000-8000-0000000000c1",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("verifyOAuthSignIn", () => {
  it("rejects when there is no email at all", async () => {
    expect(await verifyOAuthSignIn(null, "google", TEST_BRANCH)).toBeNull();
    expect(await verifyOAuthSignIn(undefined, "google", TEST_BRANCH)).toBeNull();
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it("rejects an email with no matching account — never auto-creates one", async () => {
    db.user.findUnique.mockResolvedValue(null);

    expect(await verifyOAuthSignIn("nobody@example.com", "google", TEST_BRANCH)).toBeNull();
  });

  it("rejects a matched but non-ACTIVE account", async () => {
    db.user.findUnique.mockResolvedValue(dbUser({ status: "PENDING" }));

    expect(await verifyOAuthSignIn("ahmad@example.com", "google", TEST_BRANCH)).toBeNull();
  });

  it("lowercases the email before looking it up", async () => {
    db.user.findUnique.mockResolvedValue(dbUser());

    await verifyOAuthSignIn("Ahmad@Example.com", "google", TEST_BRANCH);

    expect(db.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: "ahmad@example.com" } }),
    );
  });

  it("accepts any active role for Google", async () => {
    db.user.findUnique.mockResolvedValue(dbUser({ role: "STUDENT" }));

    const result = await verifyOAuthSignIn("ahmad@example.com", "google", TEST_BRANCH);

    expect(result).toEqual({
      id: "00000000-0000-7000-8000-000000000001",
      role: "STUDENT",
      name: "Ahmad Abdullah",
      branchId: TEST_BRANCH.branchId,
      centreId: TEST_BRANCH.centreId,
    });
  });

  it("rejects a Student/Parent/Driver on Microsoft Entra ID — staff only", async () => {
    for (const role of ["STUDENT", "PARENT", "DRIVER"]) {
      db.user.findUnique.mockResolvedValue(dbUser({ role }));
      expect(
        await verifyOAuthSignIn("person@example.com", "microsoft-entra-id", TEST_BRANCH),
      ).toBeNull();
    }
  });

  it("accepts Tutor/Admin/System Admin on Microsoft Entra ID", async () => {
    for (const role of ["TUTOR", "ADMIN", "SYSTEM_ADMIN"]) {
      db.user.findUnique.mockResolvedValue(dbUser({ role }));
      const result = await verifyOAuthSignIn("staff@example.com", "microsoft-entra-id", TEST_BRANCH);
      expect(result?.role).toBe(role);
    }
  });
});
