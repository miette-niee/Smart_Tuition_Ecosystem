"use client";

import { useActionState, useState } from "react";
import { registerAction } from "@/services/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ErrorState } from "@/components/ui/EmptyState";

const ROLE_OPTIONS = [
  { value: "STUDENT", label: "Student" },
  { value: "PARENT", label: "Parent / guardian" },
  { value: "TUTOR", label: "Tutor" },
  { value: "DRIVER", label: "Driver" },
];

export function RegisterForm({
  gradeLevelOptions,
}: {
  gradeLevelOptions: { value: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(registerAction, null);
  const [role, setRole] = useState("STUDENT");
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;

  if (state?.ok) {
    return (
      <div className="mt-6 rounded-lg border border-success/25 bg-success-surface p-4">
        <p className="text-sm font-medium text-primary">Account Created</p>
        <p className="mt-1 text-sm text-secondary">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      {state && !state.ok && (
        <ErrorState title="Could Not Create the Account" description={state.error} />
      )}

      <Select
        label="I Am A"
        name="role"
        options={ROLE_OPTIONS}
        value={role}
        onChange={(event) => setRole(event.target.value)}
        required
        error={fieldErrors?.role}
      />
      <Input label="Full Name" name="name" required error={fieldErrors?.name} />
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={fieldErrors?.email}
      />
      <Input
        label="Phone"
        name="phone"
        type="tel"
        autoComplete="tel"
        required
        error={fieldErrors?.phone}
      />

      {role === "STUDENT" && (
        <Select
          label="Standard"
          name="gradeLevelId"
          options={gradeLevelOptions}
          placeholder="Choose"
          required
          error={fieldErrors?.gradeLevelId}
        />
      )}

      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 10 characters."
        error={fieldErrors?.password}
      />
      <Input
        label="Confirm Password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        error={fieldErrors?.confirmPassword}
      />

      <Button type="submit" loading={pending} className="w-full">
        Create account
      </Button>
    </form>
  );
}
