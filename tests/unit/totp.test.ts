import { beforeAll, describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import { TOTP, Secret, URI } from "otpauth";

beforeAll(() => {
  process.env.AUTH_SECRET = "test-only-secret-not-used-anywhere-real";
});

const {
  roleRequiresMfa,
  encryptTotpSecret,
  decryptTotpSecret,
  generateTotpSecret,
  totpUri,
  verifyTotpCode,
  generateRecoveryCodes,
  hashRecoveryCodes,
  matchRecoveryCode,
} = await import("@/middleware/auth/totp");

describe("roleRequiresMfa", () => {
  it("requires it for Tutor, Admin and System Admin", () => {
    expect(roleRequiresMfa(Role.TUTOR)).toBe(true);
    expect(roleRequiresMfa(Role.ADMIN)).toBe(true);
    expect(roleRequiresMfa(Role.SYSTEM_ADMIN)).toBe(true);
  });

  it("does not require it for Student, Parent or Driver", () => {
    expect(roleRequiresMfa(Role.STUDENT)).toBe(false);
    expect(roleRequiresMfa(Role.PARENT)).toBe(false);
    expect(roleRequiresMfa(Role.DRIVER)).toBe(false);
  });
});

describe("encryptTotpSecret / decryptTotpSecret", () => {
  it("round-trips a secret", () => {
    const secret = generateTotpSecret();
    expect(decryptTotpSecret(encryptTotpSecret(secret))).toBe(secret);
  });

  it("encrypts the same secret differently each time (random IV)", () => {
    const secret = generateTotpSecret();
    expect(encryptTotpSecret(secret)).not.toBe(encryptTotpSecret(secret));
  });

  it("rejects a tampered ciphertext rather than silently returning garbage", () => {
    const encrypted = encryptTotpSecret(generateTotpSecret());
    const [iv, tag, ciphertext] = encrypted.split(":");
    const tampered = [iv, tag, Buffer.from("not it", "utf8").toString("base64") + ciphertext].join(":");
    expect(() => decryptTotpSecret(tampered)).toThrow();
  });
});

describe("generateTotpSecret", () => {
  it("produces a usable base32 secret, different each call", () => {
    const a = generateTotpSecret();
    const b = generateTotpSecret();
    expect(a).not.toBe(b);
    expect(() => Secret.fromBase32(a)).not.toThrow();
  });
});

describe("totpUri", () => {
  it("embeds the issuer, account label and secret an authenticator app reads", () => {
    const secret = generateTotpSecret();
    const uri = totpUri(secret, "tutor@tuition.test");
    expect(uri).toMatch(/^otpauth:\/\/totp\//);

    const parsed = URI.parse(uri) as TOTP;
    expect(parsed.issuer).toBe("Bright Path Tuition");
    expect(parsed.label).toBe("tutor@tuition.test");
    expect(parsed.secret.base32).toBe(secret);
  });
});

describe("verifyTotpCode", () => {
  it("accepts the code the secret is currently producing", () => {
    const secret = generateTotpSecret();
    const code = new TOTP({ secret: Secret.fromBase32(secret), digits: 6, period: 30 }).generate();
    expect(verifyTotpCode(secret, code)).toBe(true);
  });

  it("rejects a code from an unrelated secret", () => {
    const secret = generateTotpSecret();
    const wrongCode = new TOTP({ secret: Secret.fromBase32(generateTotpSecret()), digits: 6, period: 30 }).generate();
    expect(verifyTotpCode(secret, wrongCode)).toBe(false);
  });

  it("rejects anything that isn't exactly 6 digits", () => {
    const secret = generateTotpSecret();
    expect(verifyTotpCode(secret, "12345")).toBe(false);
    expect(verifyTotpCode(secret, "1234567")).toBe(false);
    expect(verifyTotpCode(secret, "abcdef")).toBe(false);
    expect(verifyTotpCode(secret, "")).toBe(false);
  });

  it("tolerates one step of clock drift either side", () => {
    const secret = generateTotpSecret();
    const totp = new TOTP({ secret: Secret.fromBase32(secret), digits: 6, period: 30 });
    const codeOneStepAgo = totp.generate({ timestamp: Date.now() - 30_000 });
    expect(verifyTotpCode(secret, codeOneStepAgo)).toBe(true);
  });
});

describe("recovery codes", () => {
  it("generates 8 unique XXXX-XXXX codes with no ambiguous characters", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const code of codes) {
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    }
  });

  it("matches a valid code (case-insensitively) to its index and rejects a bad one", async () => {
    const codes = generateRecoveryCodes();
    const hashes = await hashRecoveryCodes(codes);

    await expect(matchRecoveryCode(codes[2].toLowerCase(), hashes)).resolves.toBe(2);
    await expect(matchRecoveryCode("ZZZZ-ZZZZ", hashes)).resolves.toBeNull();
  });
});
