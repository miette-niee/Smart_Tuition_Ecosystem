import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "../AuthCard";

export const metadata: Metadata = { title: "Forgot password — Bright Path Tuition" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard>
      <h1 className="text-center text-2xl font-semibold text-primary">
        Forgot password
      </h1>

      <p className="mt-4 text-sm text-secondary">
        Passwords here are reset by the center, not by email. Contact your
        center administrator and ask them to reset your password — you will
        be asked to choose a new one the next time you sign in.
      </p>

      <p className="mt-6 text-sm text-secondary">
        <Link href="/login" className="font-medium text-primary underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
