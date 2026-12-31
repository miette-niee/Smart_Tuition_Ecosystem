"use client";

import { useState } from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { signInAction } from "@/services/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ErrorState } from "@/components/ui/EmptyState";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signInAction, null);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      {state && !state.ok && (
        <ErrorState title="Could Not Sign You In" description={state.error} />
      )}

      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        hideRequiredMark
        error={state && !state.ok ? state.fieldErrors?.email : undefined}
      />

      <div className="flex flex-col gap-1.5">
        <Input
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          hideRequiredMark
          error={state && !state.ok ? state.fieldErrors?.password : undefined}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              className="text-secondary hover:text-primary"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden />
              ) : (
                <Eye className="h-4 w-4" aria-hidden />
              )}
            </button>
          }
        />
        <Link
          href="/forgot-password"
          className="self-end text-sm font-medium text-primary underline"
        >
          Forgot password?
        </Link>
      </div>

      <Button
        type="submit"
        loading={pending}
        className="mt-4 w-full uppercase tracking-wide"
      >
        Sign in
      </Button>
    </form>
  );
}
