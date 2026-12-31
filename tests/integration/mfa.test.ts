import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { Secret, TOTP } from "otpauth";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

beforeAll(() => {
  process.env.AUTH_SECRET = "test-only-secret-not-used-anywhere-real";
});

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn(), unstable_update: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth, unstable_update } = await import("@/middleware/auth/auth");
const {
  confirmTotpEnrollment,
  finishTotpEnrollment,
  unbindOwnTotp,
  verifyTotpLogin,
  verifyRecoveryCode,
} = await import("@/services/actions/mfa");
const { issueEnrollmentTicket } = await import("@/middleware/auth/enrollmentTicket");
const { encryptTotpSecret, generateRecoveryCodes, hashRecoveryCodes, generateTotpSecret } =
  await import("@/middleware/auth/totp");

const db = asMock(prisma);
const USER_ID = sessionUser("TUTOR").id;

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

function codeFor(secret: string, offsetMs = 0): string {
  return new TOTP({ secret: Secret.fromBase32(secret), digits: 6, period: 30 }).generate({
    timestamp: Date.now() + offsetMs,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  db.loginAttempt.count.mockResolvedValue(0);
});

describe("confirmTotpEnrollment", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR", undefined, { mfaVerified: false }) } as never);
    db.user.findUnique.mockResolvedValue({ totpEnabledAt: null });
    db.user.update.mockResolvedValue({});
  });

  it("requires a signed-in session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    const result = await confirmTotpEnrollment(generateTotpSecret(), "123456");
    expect(result.ok).toBe(false);
  });

  it("refuses to overwrite an already-enrolled account", async () => {
    db.user.findUnique.mockResolvedValue({ totpEnabledAt: new Date() });
    const secret = generateTotpSecret();
    const result = await confirmTotpEnrollment(secret, codeFor(secret));
    expect(result.ok).toBe(false);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("rejects a code that doesn't match the secret shown", async () => {
    const secret = generateTotpSecret();
    const wrongCode = codeFor(generateTotpSecret());
    const result = await confirmTotpEnrollment(secret, wrongCode);
    expect(result.ok).toBe(false);
    expect(db.user.update).not.toHaveBeenCalled();
    expect(db.loginAttempt.create).toHaveBeenCalledTimes(2);
  });

  it("is rate-limited after too many attempts", async () => {
    db.loginAttempt.count.mockResolvedValue(5);
    const secret = generateTotpSecret();
    const result = await confirmTotpEnrollment(secret, codeFor(secret));
    expect(result.ok).toBe(false);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("persists the encrypted secret and server-generated recovery codes on a correct code", async () => {
    db.userRecoveryCode.deleteMany.mockResolvedValue({ count: 0 });
    db.userRecoveryCode.createMany.mockResolvedValue({ count: 8 });

    const secret = generateTotpSecret();
    const result = await confirmTotpEnrollment(secret, codeFor(secret));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.recoveryCodes).toHaveLength(8);

    const data = db.user.update.mock.calls[0][0].data;
    expect(data.totpSecret).not.toBe(secret);
    expect(data.totpEnabledAt).toBeInstanceOf(Date);

    const created = db.userRecoveryCode.createMany.mock.calls[0][0].data as {
      codeHash: string;
    }[];
    expect(created).toHaveLength(8);
    expect(created.map((row) => row.codeHash)).not.toEqual(result.recoveryCodes);

    expect(unstable_update).not.toHaveBeenCalled();
  });
});

describe("finishTotpEnrollment", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR", undefined, { mfaVerified: false }) } as never);
    db.user.update.mockResolvedValue({});
  });

  it("requires a signed-in session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    const result = await finishTotpEnrollment(issueEnrollmentTicket(USER_ID, new Date()));
    expect(result.ok).toBe(false);
  });

  it("refuses to flip the session when no authenticator was bound", async () => {
    db.user.findUnique.mockResolvedValue({ totpEnabledAt: null });
    const result = await finishTotpEnrollment(issueEnrollmentTicket(USER_ID, new Date()));
    expect(result.ok).toBe(false);
    expect(unstable_update).not.toHaveBeenCalled();
  });

  it("flips the session with the ticket issued by a completed enrollment", async () => {
    db.user.findUnique.mockResolvedValue({ totpEnabledAt: null });
    const secret = generateTotpSecret();
    const enrolled = await confirmTotpEnrollment(secret, codeFor(secret));
    if (!enrolled.ok) throw new Error(enrolled.error);

    const { totpEnabledAt } = db.user.update.mock.calls[0][0].data;
    db.user.findUnique.mockResolvedValue({ totpEnabledAt });
    const result = await finishTotpEnrollment(enrolled.ticket);

    expect(result.ok).toBe(true);
    expect(unstable_update).toHaveBeenCalledWith({ user: { mfaVerified: true } });
  });

  it("refuses a missing, forged, foreign, superseded or expired ticket on an enrolled account", async () => {
    const enrolledAt = new Date();
    db.user.findUnique.mockResolvedValue({ totpEnabledAt: enrolledAt });

    vi.useFakeTimers({ now: Date.now() - 11 * 60 * 1000 });
    const expired = issueEnrollmentTicket(USER_ID, enrolledAt);
    vi.useRealTimers();

    const tickets = [
      undefined as unknown as string,
      "",
      `${Date.now() + 60_000}.forged`,
      issueEnrollmentTicket("00000000-0000-7000-8000-000000000002", enrolledAt),
      issueEnrollmentTicket(USER_ID, new Date(enrolledAt.getTime() - 1)),
      expired,
    ];
    for (const ticket of tickets) {
      expect((await finishTotpEnrollment(ticket)).ok).toBe(false);
    }
    expect(unstable_update).not.toHaveBeenCalled();
  });
});

describe("unbindOwnTotp", () => {
  const PASSWORD = "a-real-password-123";

  beforeEach(async () => {
    db.user.findUnique.mockResolvedValue({
      totpEnabledAt: new Date(),
      passwordHash: await bcrypt.hash(PASSWORD, 4),
    });
  });

  it("refuses a session that has not cleared its second step", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN", undefined, { mfaVerified: false }) } as never);
    const result = await unbindOwnTotp(null, form({ password: PASSWORD }));
    expect(result.ok).toBe(false);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("refuses a session that still has to set its own password", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { ...sessionUser("ADMIN"), mustChangePassword: true } } as never);
    const result = await unbindOwnTotp(null, form({ password: PASSWORD }));
    expect(result.ok).toBe(false);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("removes the authenticator for a verified session with the right password", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    const result = await unbindOwnTotp(null, form({ password: PASSWORD }));
    expect(result.ok).toBe(true);
    expect(db.user.update.mock.calls[0][0].data).toEqual({ totpSecret: null, totpEnabledAt: null });
  });
});

describe("verifyTotpLogin", () => {
  it("requires a signed-in session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    const result = await verifyTotpLogin(null, form({ code: "123456" }));
    expect(result.ok).toBe(false);
  });

  it("is a no-op success if already verified", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN", undefined, { mfaVerified: true }) } as never);
    const result = await verifyTotpLogin(null, form({ code: "000000" }));
    expect(result.ok).toBe(true);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  describe("with an mfa-pending session", () => {
    let secret: string;

    beforeEach(() => {
      secret = generateTotpSecret();
      vi.mocked(auth).mockResolvedValue({
        user: sessionUser("SYSTEM_ADMIN", undefined, { mfaVerified: false }),
      } as never);
      db.user.findUnique.mockResolvedValue({
        totpSecret: encryptTotpSecret(secret),
        totpEnabledAt: new Date(),
      });
    });

    it("rejects an account with no authenticator enrolled yet", async () => {
      db.user.findUnique.mockResolvedValue({ totpSecret: null, totpEnabledAt: null });
      const result = await verifyTotpLogin(null, form({ code: codeFor(secret) }));
      expect(result.ok).toBe(false);
    });

    it("rejects the wrong code and records the attempt", async () => {
      const result = await verifyTotpLogin(null, form({ code: "000000" }));
      expect(result.ok).toBe(false);
      expect(db.loginAttempt.create).toHaveBeenCalled();
      expect(unstable_update).not.toHaveBeenCalled();
    });

    it("accepts the correct code and flips the session", async () => {
      const result = await verifyTotpLogin(null, form({ code: codeFor(secret) }));
      expect(result.ok).toBe(true);
      expect(unstable_update).toHaveBeenCalledWith({ user: { mfaVerified: true } });
    });

    it("is rate-limited after too many attempts", async () => {
      db.loginAttempt.count.mockResolvedValue(5);
      const result = await verifyTotpLogin(null, form({ code: codeFor(secret) }));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("Too many");
      expect(unstable_update).not.toHaveBeenCalled();
    });
  });
});

describe("verifyRecoveryCode", () => {
  it("requires a signed-in session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    const result = await verifyRecoveryCode(null, form({ code: "AAAA-BBBB" }));
    expect(result.ok).toBe(false);
  });

  describe("with an mfa-pending session and stored codes", () => {
    let codes: string[];

    beforeEach(async () => {
      codes = generateRecoveryCodes();
      vi.mocked(auth).mockResolvedValue({
        user: sessionUser("ADMIN", undefined, { mfaVerified: false }),
      } as never);
      const hashes = await hashRecoveryCodes(codes);
      db.userRecoveryCode.findMany.mockResolvedValue(
        hashes.map((codeHash, i) => ({ id: `rc-${i}`, codeHash })),
      );
      db.userRecoveryCode.updateMany.mockResolvedValue({ count: 1 });
    });

    it("rejects an unrecognized or already-used code", async () => {
      const result = await verifyRecoveryCode(null, form({ code: "ZZZZ-ZZZZ" }));
      expect(result.ok).toBe(false);
      expect(db.userRecoveryCode.updateMany).not.toHaveBeenCalled();
    });

    it("consumes the matched code (case-insensitively) and flips the session", async () => {
      const result = await verifyRecoveryCode(null, form({ code: codes[3].toLowerCase() }));
      expect(result.ok).toBe(true);

      const spent = db.userRecoveryCode.updateMany.mock.calls[0][0];
      expect(spent.where).toEqual({ id: "rc-3", usedAt: null });
      expect(spent.data.usedAt).toBeInstanceOf(Date);
      if (result.ok) expect(result.message).toContain("7 recovery codes left");
      expect(unstable_update).toHaveBeenCalledWith({ user: { mfaVerified: true } });
    });

    it("says so when that was the last recovery code", async () => {
      const [onlyHash] = await hashRecoveryCodes([codes[0]]);
      db.userRecoveryCode.findMany.mockResolvedValue([{ id: "rc-0", codeHash: onlyHash }]);
      const result = await verifyRecoveryCode(null, form({ code: codes[0] }));
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.message).toContain("last recovery code");
    });
  });
});
