"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/middleware/auth/auth";
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  DEMO_SWITCHING_ENABLED,
} from "@/lib/demo-accounts";

export async function switchDemoAccount(formData: FormData): Promise<void> {
  if (!DEMO_SWITCHING_ENABLED) {
    throw new Error("Demo account switching is disabled outside development.");
  }

  const email = String(formData.get("email") ?? "");
  const account = DEMO_ACCOUNTS.find((row) => row.email === email);
  if (!account) throw new Error("Not a demo account.");

  try {
    await signIn("credentials", {
      email: account.email,
      password: DEMO_PASSWORD,
      redirectTo: account.home,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      throw new Error(
        `Could not sign in as ${account.email} — the seed data may be out of date. Try running "npm run db:seed" and reloading.`,
      );
    }
    throw error;
  }
}
