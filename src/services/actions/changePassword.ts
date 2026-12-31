"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/models/db/prisma";
import { unstable_update } from "@/middleware/auth/auth";
import { getSessionPasswordState } from "@/middleware/auth/guards";
import { credentialStamp } from "@/middleware/auth/keyedHash";
import { changePasswordSchema } from "@/models/validation/auth";
import { clientIp, isRateLimited, recordAttempt } from "@/middleware/auth/rateLimit";
import { passwordChanged } from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

const MAX_ATTEMPTS = 5;
const TOO_MANY_ATTEMPTS_MESSAGE = "Too many attempts. Wait 15 minutes and try again.";

export async function changePasswordFirstLogin(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const state = await getSessionPasswordState();
    if (!state) return fail("Sign in to continue.");
    if (!state.mustChangePassword) return ok();

    const ipKey = `changepw:ip:${await clientIp()}`;
    const userKey = `changepw:user:${state.user.id}`;
    if ((await isRateLimited(ipKey, MAX_ATTEMPTS)) || (await isRateLimited(userKey, MAX_ATTEMPTS))) {
      return fail(TOO_MANY_ATTEMPTS_MESSAGE);
    }

    const parsed = changePasswordSchema.safeParse({
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
    });
    if (!parsed.success) {
      await recordAttempt(ipKey);
      await recordAttempt(userKey);
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    await prisma.user.update({
      where: { id: state.user.id },
      data: { passwordHash, mustChangePassword: false },
    });

    await unstable_update({
      user: { mustChangePassword: false, credentialStamp: credentialStamp(passwordHash) },
    });
    await passwordChanged(state.user.id, { at: new Date().toISOString().slice(0, 16) });

    return ok();
  });
}
