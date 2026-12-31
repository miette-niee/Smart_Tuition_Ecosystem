import Link from "next/link";
import type { Metadata } from "next";
import { RegisterForm } from "./RegisterForm";
import { listGradeLevels } from "@/services/queries/common";
import { AuthCard } from "../AuthCard";

export const metadata: Metadata = { title: "Register — Bright Path Tuition" };

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const gradeLevels = await listGradeLevels();
  return (
    <AuthCard>
      <h1 className="text-lg text-primary">Create an Account</h1>
      <p className="mt-1 text-sm text-secondary">
        An admin approves new accounts before the first sign-in.
      </p>

      <RegisterForm
        gradeLevelOptions={gradeLevels.map((level) => ({
          value: level.id,
          label: level.label,
        }))}
      />

      <p className="mt-6 border-t border-border pt-4 text-sm text-secondary">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-primary underline">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
