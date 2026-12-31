"use server";

import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  clearRecoveryCodes,
  consumeRecoveryCode,
  storeRecoveryCodes,
} from "@/services/people/recovery-codes";
import { unstable_update } from "@/middleware/auth/auth";
import { getSessionMfaState, requireRoleForAction } from "@/middleware/auth/guards";
import { clientIp, isRateLimited, recordAttempt } from "@/middleware/auth/rateLimit";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  hashRecoveryCodes,
  verifyTotpCode,
} from "@/middleware/auth/totp";
import { twoFactorChanged, twoFactorResetByAdmin } from "@/services/notifications/alerts";
import { fail, guarded, ok, type ActionResult } from "./result";

const MAX_MFA_ATTEMPTS = 5;
const TOO_MANY_ATTEMPTS_MESSAGE = "Too many attempts. Wait 15 minutes and try again.";
const GENERIC_CODE_ERROR = "That code didn't work — check the time on your device and try again.";

async function markMfaVerified(): Promise<void> {
  await unstable_update({ user: { mfaVerified: true } });
}

export type EnrollResult =
  | { ok: true; recoveryCodes: string[] }
  | { ok: false; error: string };

export async function confirmTotpEnrollment(
  secret: string,
  code: string,
): Promise<EnrollResult> {
  const state = await getSessionMfaState();
  if (!state) return { ok: false, error: "Sign in to continue." };

  const existing = await prisma.user.findUnique({
    where: { id: state.user.id },
    select: { totpEnabledAt: true },
  });
  if (existing?.totpEnabledAt) {
    return { ok: false, error: "An authenticator is already set up on this account." };
  }

  if (!verifyTotpCode(secret, code)) {
    return { ok: false, error: GENERIC_CODE_ERROR };
  }

  const recoveryCodes = generateRecoveryCodes();
  await prisma.user.update({
    where: { id: state.user.id },
    data: {
      totpSecret: encryptTotpSecret(secret),
      totpEnabledAt: new Date(),
    },
  });
  await storeRecoveryCodes(state.user.id, await hashRecoveryCodes(recoveryCodes));
  await twoFactorChanged(state.user.id, {
    enabled: true,
    at: new Date().toISOString().slice(0, 16),
  });

  return { ok: true, recoveryCodes };
}

export async function finishTotpEnrollment(): Promise<ActionResult> {
  const state = await getSessionMfaState();
  if (!state) return fail("Sign in to continue.");

  const user = await prisma.user.findUnique({
    where: { id: state.user.id },
    select: { totpEnabledAt: true },
  });
  if (!user?.totpEnabledAt) {
    return fail("Set up your authenticator before continuing.");
  }

  await markMfaVerified();
  return ok();
}

export async function verifyTotpLogin(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const state = await getSessionMfaState();
  if (!state) return fail("Sign in to continue.");
  if (state.mfaVerified) return ok();

  const ipKey = `mfa:ip:${await clientIp()}`;
  const userKey = `mfa:user:${state.user.id}`;
  if ((await isRateLimited(ipKey, MAX_MFA_ATTEMPTS)) || (await isRateLimited(userKey, MAX_MFA_ATTEMPTS))) {
    return fail(TOO_MANY_ATTEMPTS_MESSAGE);
  }

  const code = String(formData.get("code") ?? "").trim();
  const user = await prisma.user.findUnique({
    where: { id: state.user.id },
    select: { totpSecret: true, totpEnabledAt: true },
  });
  if (!user?.totpEnabledAt || !user.totpSecret) {
    return fail("No authenticator is set up on this account yet.");
  }

  if (!verifyTotpCode(decryptTotpSecret(user.totpSecret), code)) {
    await Promise.all([recordAttempt(ipKey), recordAttempt(userKey)]);
    return fail(GENERIC_CODE_ERROR);
  }

  await markMfaVerified();
  return ok();
}

export async function verifyRecoveryCode(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const state = await getSessionMfaState();
  if (!state) return fail("Sign in to continue.");
  if (state.mfaVerified) return ok();

  const ipKey = `mfa:ip:${await clientIp()}`;
  const userKey = `mfa:user:${state.user.id}`;
  if ((await isRateLimited(ipKey, MAX_MFA_ATTEMPTS)) || (await isRateLimited(userKey, MAX_MFA_ATTEMPTS))) {
    return fail(TOO_MANY_ATTEMPTS_MESSAGE);
  }

  const code = String(formData.get("code") ?? "").trim();
  const spent = await consumeRecoveryCode(state.user.id, code, await clientIp());
  if (!spent) {
    await Promise.all([recordAttempt(ipKey), recordAttempt(userKey)]);
    return fail("That recovery code isn't valid — check for typos, or it's already been used.");
  }

  const remaining = spent.remaining;

  await markMfaVerified();
  return ok(
    remaining > 0
      ? `Signed in. ${remaining} recovery code${remaining === 1 ? "" : "s"} left.`
      : "Signed in. That was your last recovery code — set up your authenticator again soon.",
  );
}

export async function unbindOwnTotp(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const state = await getSessionMfaState();
    if (!state) return fail("Sign in to continue.");

    const ipKey = `mfa-unbind:ip:${await clientIp()}`;
    const userKey = `mfa-unbind:user:${state.user.id}`;
    if ((await isRateLimited(ipKey, MAX_MFA_ATTEMPTS)) || (await isRateLimited(userKey, MAX_MFA_ATTEMPTS))) {
      return fail(TOO_MANY_ATTEMPTS_MESSAGE);
    }

    const password = String(formData.get("password") ?? "");
    const user = await prisma.user.findUnique({
      where: { id: state.user.id },
      omit: { passwordHash: false },
    });
    if (!user?.totpEnabledAt) {
      return fail("No authenticator is set up on this account.");
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      await Promise.all([recordAttempt(ipKey), recordAttempt(userKey)]);
      return fail("That password didn't match.", { password: "That password didn't match." });
    }

    await prisma.user.update({
      where: { id: state.user.id },
      data: { totpSecret: null, totpEnabledAt: null },
    });
    await clearRecoveryCodes(state.user.id);
    await twoFactorChanged(state.user.id, {
      enabled: false,
      at: new Date().toISOString().slice(0, 16),
    });

    return ok("Authenticator removed from your account.");
  });
}

export async function adminUnbindTotp(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const userId = String(formData.get("userId") ?? "");
    if (!userId) return fail("Missing account.");

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, totpEnabledAt: true },
    });
    if (!target) return fail("Account not found.");
    if (!target.totpEnabledAt) {
      return fail("This account doesn't have an authenticator set up.");
    }

    await prisma.user.update({
      where: { id: userId },
      data: { totpSecret: null, totpEnabledAt: null },
    });
    await clearRecoveryCodes(userId);
    await twoFactorResetByAdmin(userId, { at: new Date().toISOString().slice(0, 16) });

    return ok(`Authenticator unbound for ${target.name}. They'll set up a new one next time they sign in.`);
  });
}
