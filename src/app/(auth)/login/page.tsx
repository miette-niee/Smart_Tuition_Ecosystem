import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";
import { OAuthButtons } from "./OAuthButtons";
import { ErrorState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Sign in — Bright Path Tuition" };

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  AccessDenied:
    "That account isn't set up here yet, or has been suspended. Ask the center to check your account, or sign in with your email and password instead.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; error?: string }>;
}) {
  const { reason, error } = await searchParams;
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const microsoftEnabled = Boolean(
    process.env.MICROSOFT_ENTRA_ID_CLIENT_ID && process.env.MICROSOFT_ENTRA_ID_CLIENT_SECRET,
  );

  return (
    <div>
      <h1 className="py-4 text-center text-2xl font-semibold text-primary">Sign In</h1>

      {reason === "expired" && (
        <ErrorState
          className="mt-4"
          title="Your Session Expired"
          description="For your security, you were signed out after a period of inactivity. Sign in again to continue."
        />
      )}

      {error && (
        <ErrorState
          className="mt-4"
          title="Could Not Sign You In"
          description={OAUTH_ERROR_MESSAGES[error] ?? "Something went wrong. Try again, or sign in with your email and password instead."}
        />
      )}

      <LoginForm />

      <OAuthButtons googleEnabled={googleEnabled} microsoftEnabled={microsoftEnabled} />

      <p className="mt-6 text-sm text-secondary">
        No account yet?{" "}
        <Link href="/register" className="font-medium text-primary underline">
          Register
        </Link>
      </p>
    </div>
  );
}
