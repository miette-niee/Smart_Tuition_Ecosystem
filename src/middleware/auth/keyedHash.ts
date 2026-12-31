import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

export function keyedHash(purpose: string, value: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set.");
  const key = Buffer.from(hkdfSync("sha256", secret, "", `bright-path:${purpose}`, 32));
  return createHmac("sha256", key).update(value).digest("base64url");
}

export function sameHash(given: unknown, expected: string): boolean {
  if (typeof given !== "string") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function credentialStamp(passwordHash: string): string {
  return keyedHash("credential-stamp", passwordHash);
}
