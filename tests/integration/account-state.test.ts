import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { encode } from "next-auth/jwt";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

const SECRET = "test-only-secret-not-used-anywhere-real";
process.env.AUTH_SECRET = SECRET;

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn(), unstable_update: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth, unstable_update } = await import("@/middleware/auth/auth");
const { isSessionCurrent, readCredentialStamp } = await vi.importActual<
  typeof import("@/middleware/auth/accountState")
>("@/middleware/auth/accountState");
const mockedState = await import("@/middleware/auth/accountState");
const { credentialStamp } = await import("@/middleware/auth/keyedHash");
const { getSessionUser } = await import("@/middleware/auth/guards");
const { changePasswordFirstLogin } = await import("@/services/actions/changePassword");

const db = asMock(prisma);
const USER = sessionUser("TUTOR");
const ACCOUNT = { status: "ACTIVE", deletedAt: null, role: "TUTOR", passwordHash: "hash-one" };
const STAMP = credentialStamp("hash-one");
const COOKIE = "authjs.session-token";

async function reissuedCookie(claims: Record<string, unknown>) {
  const token = await encode({ token: claims, secret: SECRET, salt: COOKIE });
  vi.mocked(cookies).mockResolvedValue({ toString: () => `${COOKIE}=${token}` } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(cookies).mockResolvedValue({ toString: () => "" } as never);
  vi.mocked(mockedState.isSessionCurrent).mockResolvedValue(true);
  db.user.findUnique.mockResolvedValue(ACCOUNT);
});

describe("isSessionCurrent", () => {
  it("accepts an active account whose role and password are unchanged", async () => {
    expect(await isSessionCurrent(USER.id, "TUTOR", STAMP)).toBe(true);
  });

  it.each([
    ["missing", null],
    ["suspended", { ...ACCOUNT, status: "SUSPENDED" }],
    ["deleted", { ...ACCOUNT, deletedAt: new Date() }],
    ["changed role", { ...ACCOUNT, role: "STUDENT" }],
    ["changed password", { ...ACCOUNT, passwordHash: "hash-two" }],
  ])("rejects a session on a %s account", async (_label, account) => {
    db.user.findUnique.mockResolvedValue(account);
    expect(await isSessionCurrent(USER.id, "TUTOR", STAMP)).toBe(false);
  });

  it("rejects a session issued before stamps existed", async () => {
    expect(await isSessionCurrent(USER.id, "TUTOR", undefined)).toBe(false);
  });

  it("accepts the old session while the request that changed the password finishes", async () => {
    db.user.findUnique.mockResolvedValue({ ...ACCOUNT, passwordHash: "hash-two" });
    await reissuedCookie({ uid: USER.id, credentialStamp: credentialStamp("hash-two") });
    expect(await isSessionCurrent(USER.id, "TUTOR", STAMP)).toBe(true);
  });

  it("ignores a reissued cookie that belongs to someone else", async () => {
    db.user.findUnique.mockResolvedValue({ ...ACCOUNT, passwordHash: "hash-two" });
    await reissuedCookie({ uid: "someone-else", credentialStamp: credentialStamp("hash-two") });
    expect(await isSessionCurrent(USER.id, "TUTOR", STAMP)).toBe(false);
  });
});

describe("readCredentialStamp", () => {
  it("matches the stamp of the stored password, and is empty without an account", async () => {
    expect(await readCredentialStamp(USER.id)).toBe(STAMP);
    db.user.findUnique.mockResolvedValue(null);
    expect(await readCredentialStamp(USER.id)).toBeNull();
  });
});

describe("a session that is no longer current", () => {
  it("is signed out by the guards", async () => {
    vi.mocked(auth).mockResolvedValue({ user: USER } as never);
    vi.mocked(mockedState.isSessionCurrent).mockResolvedValue(false);
    await expect(getSessionUser()).rejects.toThrow("NEXT_REDIRECT:/api/auth/branch-mismatch-signout");
  });
});

describe("changePasswordFirstLogin", () => {
  it("restamps the session with the new password", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { ...USER, mustChangePassword: true } } as never);
    const data = new FormData();
    data.append("password", "Sufficiently1Long!");
    data.append("confirmPassword", "Sufficiently1Long!");

    const result = await changePasswordFirstLogin(null, data);

    expect(result.ok).toBe(true);
    const { passwordHash } = db.user.update.mock.calls[0][0].data;
    expect(unstable_update).toHaveBeenCalledWith({
      user: { mustChangePassword: false, credentialStamp: credentialStamp(passwordHash) },
    });
  });
});
