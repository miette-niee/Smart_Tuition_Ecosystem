"use client";

import { Check } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changePasswordFirstLogin } from "@/services/actions/changePassword";
import type { ActionResult } from "@/services/actions/result";
import { signOutAction } from "@/services/actions/auth";
import { Button } from "@/components/ui/Button";
import { Field, controlClasses, controlErrorClasses } from "@/components/ui/Field";
import { ErrorState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/cn";

type Rule = { label: string; test: (value: string) => boolean };

const RULES: Rule[] = [
  { label: "At least 8 characters", test: (v) => v.trim().length >= 8 },
  { label: "One uppercase letter", test: (v) => /[A-Z]/.test(v) },
  { label: "One lowercase letter", test: (v) => /[a-z]/.test(v) },
  { label: "One digit", test: (v) => /[0-9]/.test(v) },
  { label: "One special character", test: (v) => /[^A-Za-z0-9]/.test(v) },
  { label: "No spaces", test: (v) => v.trim().length > 0 && !/\s/.test(v.trim()) },
];

export function ChangePasswordForm({ offerOptionalMfa }: { offerOptionalMfa: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const showPrompt = state?.ok === true && offerOptionalMfa;

  useEffect(() => {
    if (state?.ok && !offerOptionalMfa) router.push("/");
  }, [state, offerOptionalMfa, router]);

  const rulesPass = RULES.every((rule) => rule.test(password));
  const matches = password.length > 0 && password.trim() === confirmPassword.trim();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await changePasswordFirstLogin(null, formData);
      setState(result);
    });
  }

  if (showPrompt) {
    return (
      <div>
        <h1 className="text-lg text-primary">Password Updated</h1>
        <p className="mt-1 text-sm text-secondary">
          Would you like to set up an authenticator app for extra sign-in security?
          You can always do this later from Settings.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <Button type="button" className="w-full" onClick={() => router.push("/login/setup-mfa")}>
            Set Up Google Authenticator
          </Button>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="text-sm text-secondary underline hover:text-primary"
          >
            Skip for now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-lg text-primary">Set a New Password</h1>
      <p className="mt-1 text-sm text-secondary">
        This account was created with a temporary password. Choose your own before continuing.
      </p>

      {state && !state.ok && (
        <ErrorState className="mt-4" title="Could Not Update Your Password" description={state.error} />
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <Field
          label="New Password"
          htmlFor="password"
          required
          error={state && !state.ok ? state.fieldErrors?.password : undefined}
        >
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={cn(controlClasses, state && !state.ok && state.fieldErrors?.password && controlErrorClasses)}
          />
        </Field>

        <ul className="-mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
          {RULES.map((rule) => {
            const pass = password.length > 0 && rule.test(password);
            return (
              <li
                key={rule.label}
                className={cn(pass ? "text-success" : "text-secondary")}
              >
                {pass ? "✓" : "•"} {rule.label}
              </li>
            );
          })}
        </ul>

        <Field
          label="Confirm New Password"
          htmlFor="confirmPassword"
          required
          error={
            state && !state.ok
              ? state.fieldErrors?.confirmPassword
              : confirmPassword.length > 0 && !matches
                ? "Both passwords must match."
                : undefined
          }
        >
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className={cn(
              controlClasses,
              ((state && !state.ok && state.fieldErrors?.confirmPassword) ||
                (confirmPassword.length > 0 && !matches)) &&
                controlErrorClasses,
            )}
          />
        </Field>

        <Button
          type="submit"
          variant="success"
          icon={Check}
          loading={pending}
          disabled={!rulesPass || !matches}
          className="w-full"
        >
          Update Password
        </Button>
      </form>

      <form action={signOutAction} className="mt-6 border-t border-border pt-4">
        <button type="submit" className="text-sm text-secondary underline hover:text-primary">
          Sign out
        </button>
      </form>
    </div>
  );
}
