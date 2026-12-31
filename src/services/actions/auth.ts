"use server";

import { AuthError } from "next-auth";
import bcrypt from "bcryptjs";
import { Prisma, Role } from "@prisma/client";
import { signIn, signOut } from "@/middleware/auth/auth";
import { prisma } from "@/models/db/prisma";
import { credentialsSchema, registerSchema } from "@/models/validation/auth";
import { clientIp, isRateLimited, recordAttempt } from "@/middleware/auth/rateLimit";
import { repeatedFailedSignIns } from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

const MAX_LOGIN_ATTEMPTS = 5;
const TOO_MANY_ATTEMPTS_MESSAGE =
  "Too many sign-in attempts. Wait 15 minutes and try again.";

export async function signInAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return fail(
      "Check the fields below.",
      firstErrors(parsed.error.flatten().fieldErrors),
    );
  }

  const email = parsed.data.email.toLowerCase();
  const emailKey = `login:email:${email}`;
  const ipKey = `login:ip:${await clientIp()}`;
  if ((await isRateLimited(emailKey, MAX_LOGIN_ATTEMPTS)) || (await isRateLimited(ipKey, MAX_LOGIN_ATTEMPTS))) {
    await repeatedFailedSignIns({
      count: MAX_LOGIN_ATTEMPTS,
      window: new Date().toISOString().slice(0, 13),
    });
    return fail(TOO_MANY_ATTEMPTS_MESSAGE);
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/",
    });
    return ok();
  } catch (error) {
    if (error instanceof AuthError) {
      await Promise.all([recordAttempt(emailKey), recordAttempt(ipKey)]);
      return fail(
        "That email and password combination did not match an active account. If you registered recently, an admin still needs to approve it.",
      );
    }
    throw error;
  }
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function signInWithGoogleAction() {
  await signIn("google", { redirectTo: "/" });
}

export async function signInWithMicrosoftAction() {
  await signIn("microsoft-entra-id", { redirectTo: "/" });
}

const MAX_REGISTER_ATTEMPTS_PER_IP = 20;

type ProfileCreate = Pick<
  Prisma.UserCreateInput,
  "studentProfile" | "tutorProfile" | "parentProfile" | "driverProfile"
>;

async function profileForRole(
  role: Role,
  gradeLevelId: string | undefined,
): Promise<{ data: ProfileCreate } | { error: ActionResult }> {
  switch (role) {
    case Role.STUDENT: {
      const gradeLevel = await prisma.gradeLevel.findFirst({
        where: { id: gradeLevelId, isActive: true },
        select: { id: true },
      });
      if (!gradeLevel) {
        return {
          error: fail("Check the fields below.", {
            gradeLevelId: "Select the student's current form/level.",
          }),
        };
      }
      return { data: { studentProfile: { create: { gradeLevelId: gradeLevel.id } } } };
    }
    case Role.TUTOR:
      return { data: { tutorProfile: { create: {} } } };
    case Role.PARENT:
      return { data: { parentProfile: { create: {} } } };
    case Role.DRIVER:
      return { data: { driverProfile: { create: {} } } };
    default:
      return { data: {} };
  }
}

export async function registerAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const ipKey = `register:ip:${await clientIp()}`;
    if (await isRateLimited(ipKey, MAX_REGISTER_ATTEMPTS_PER_IP)) {
      return fail(TOO_MANY_ATTEMPTS_MESSAGE);
    }
    await recordAttempt(ipKey);

    const parsed = registerSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
      role: formData.get("role"),
      gradeLevelId: formData.get("gradeLevelId") || undefined,
    });

    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    if (parsed.data.role === Role.ADMIN || parsed.data.role === Role.SYSTEM_ADMIN) {
      return fail("Admin accounts are created by the center, not self-registered.");
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return fail("An account already uses that email. Try signing in instead.", {
        email: "This email is already registered.",
      });
    }

    const profile = await profileForRole(parsed.data.role, parsed.data.gradeLevelId);
    if ("error" in profile) return profile.error;

    await prisma.user.create({
      data: {
        email,
        name: parsed.data.name,
        phone: parsed.data.phone,
        role: parsed.data.role,
        status: "PENDING",
        passwordHash: await bcrypt.hash(parsed.data.password, 10),
        ...profile.data,
      },
    });

    return ok(
      "Account created. An admin needs to approve it before you can sign in.",
    );
  });
}
