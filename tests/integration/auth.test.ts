import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { createPrismaMock, asMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { verifyCredentials } = await import("@/middleware/auth/verifyCredentials");
const { credentialStamp } = await import("@/middleware/auth/keyedHash");

const db = asMock(prisma);

const PASSWORD = "a-real-password-123";
let passwordHash: string;

const TEST_BRANCH = {
  branchId: "00000000-0000-7000-8000-0000000000b1",
  centreId: "00000000-0000-7000-8000-0000000000c1",
};

const BASE_USER = {
  id: "01a01515-0000-7000-8000-000000000001",
  email: "student@tuition.test",
  name: "Test Student",
  role: "STUDENT",
  status: "ACTIVE",
};

beforeEach(async () => {
  vi.clearAllMocks();
  process.env.AUTH_SECRET = "test-only-secret-not-used-anywhere-real";
  passwordHash = await bcrypt.hash(PASSWORD, 10);
});

describe("verifyCredentials", () => {
  it("returns the user for a correct email and password", async () => {
    db.user.findUnique.mockResolvedValue({ ...BASE_USER, passwordHash });

    const result = await verifyCredentials(
      { email: BASE_USER.email, password: PASSWORD },
      TEST_BRANCH,
    );

    expect(result).toEqual({
      id: BASE_USER.id,
      email: BASE_USER.email,
      name: BASE_USER.name,
      role: BASE_USER.role,
      mustChangePassword: undefined,
      credentialStamp: credentialStamp(passwordHash),
      branchId: TEST_BRANCH.branchId,
      centreId: TEST_BRANCH.centreId,
    });
  });

  it("looks the account up by a lowercased email, however it was typed", async () => {
    db.user.findUnique.mockResolvedValue({ ...BASE_USER, passwordHash });

    await verifyCredentials({ email: "Student@Tuition.TEST", password: PASSWORD }, TEST_BRANCH);

    expect(db.user.findUnique.mock.calls[0][0].where.email).toBe("student@tuition.test");
  });

  it("rejects the wrong password without revealing which part was wrong", async () => {
    db.user.findUnique.mockResolvedValue({ ...BASE_USER, passwordHash });

    const result = await verifyCredentials(
      { email: BASE_USER.email, password: "not-the-right-password" },
      TEST_BRANCH,
    );

    expect(result).toBeNull();
  });

  it("rejects an email with no matching account", async () => {
    db.user.findUnique.mockResolvedValue(null);

    const result = await verifyCredentials(
      { email: "nobody@tuition.test", password: PASSWORD },
      TEST_BRANCH,
    );

    expect(result).toBeNull();
  });

  it("rejects a PENDING account even with the correct password", async () => {
    db.user.findUnique.mockResolvedValue({ ...BASE_USER, status: "PENDING", passwordHash });

    const result = await verifyCredentials(
      { email: BASE_USER.email, password: PASSWORD },
      TEST_BRANCH,
    );

    expect(result).toBeNull();
  });

  it("rejects a SUSPENDED account even with the correct password", async () => {
    db.user.findUnique.mockResolvedValue({ ...BASE_USER, status: "SUSPENDED", passwordHash });

    const result = await verifyCredentials(
      { email: BASE_USER.email, password: PASSWORD },
      TEST_BRANCH,
    );

    expect(result).toBeNull();
  });

  it("rejects a deleted account even with the correct password", async () => {
    db.user.findUnique.mockResolvedValue({ ...BASE_USER, deletedAt: new Date(), passwordHash });

    const result = await verifyCredentials(
      { email: BASE_USER.email, password: PASSWORD },
      TEST_BRANCH,
    );

    expect(result).toBeNull();
  });

  it("spends a password comparison even when no account can match", async () => {
    const compare = vi.spyOn(bcrypt, "compare");

    db.user.findUnique.mockResolvedValue(null);
    await verifyCredentials({ email: "nobody@tuition.test", password: PASSWORD }, TEST_BRANCH);
    expect(compare).toHaveBeenCalledTimes(1);

    db.user.findUnique.mockResolvedValue({ ...BASE_USER, status: "SUSPENDED", passwordHash });
    await verifyCredentials({ email: BASE_USER.email, password: PASSWORD }, TEST_BRANCH);
    expect(compare).toHaveBeenCalledTimes(2);

    compare.mockRestore();
  });

  it("rejects malformed credentials before ever touching the database", async () => {
    const result = await verifyCredentials({ email: "not-an-email", password: "" }, TEST_BRANCH);

    expect(result).toBeNull();
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });
});
