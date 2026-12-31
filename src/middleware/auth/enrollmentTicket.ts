import { keyedHash, sameHash } from "./keyedHash";

const TICKET_LIFETIME_MS = 10 * 60 * 1000;

function signature(userId: string, enrolledAt: Date, expiresAt: number): string {
  return keyedHash("mfa-enrollment-ticket", `${userId}|${enrolledAt.getTime()}|${expiresAt}`);
}

export function issueEnrollmentTicket(userId: string, enrolledAt: Date): string {
  const expiresAt = Date.now() + TICKET_LIFETIME_MS;
  return `${expiresAt}.${signature(userId, enrolledAt, expiresAt)}`;
}

export function isEnrollmentTicketValid(ticket: unknown, userId: string, enrolledAt: Date): boolean {
  if (typeof ticket !== "string") return false;
  const [expiry, given] = ticket.split(".");
  const expiresAt = Number(expiry);
  if (!Number.isSafeInteger(expiresAt) || expiresAt < Date.now()) return false;
  return sameHash(given, signature(userId, enrolledAt, expiresAt));
}
