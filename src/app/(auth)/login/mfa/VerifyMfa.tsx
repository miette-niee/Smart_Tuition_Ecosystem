"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { verifyTotpLogin, verifyRecoveryCode } from "@/services/actions/mfa";
import { signOutAction } from "@/services/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { OtpInput } from "@/components/ui/OtpInput";
import { ErrorState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

export function VerifyMfa() {
  const router = useRouter();
  const toast = useToast();
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [codeState, codeFormAction, codePending] = useActionState(verifyTotpLogin, null);
  const [recoveryState, recoveryFormAction, recoveryPending] = useActionState(
    verifyRecoveryCode,
    null,
  );

  const state = useRecovery ? recoveryState : codeState;
  const formAction = useRecovery ? recoveryFormAction : codeFormAction;
  const pending = useRecovery ? recoveryPending : codePending;

  const navigated = useRef(false);
  useEffect(() => {
    if (!state?.ok || navigated.current) return;
    navigated.current = true;
    if (state.message) toast(state.message, "success");
    router.push("/");
  }, [state, router, toast]);

  return (
    <div>
      <h1 className="text-lg text-primary">Enter Your Code</h1>
      <p className="mt-1 text-sm text-secondary">
        {useRecovery
          ? "Enter one of the recovery codes you saved when you set this up."
          : "Open your authenticator app and enter the 6-digit code it's showing."}
      </p>

      {state && !state.ok && (
        <ErrorState className="mt-4" title="Could Not Verify That" description={state.error} />
      )}

      <form key={useRecovery ? "recovery" : "code"} action={formAction} className="mt-6 flex flex-col gap-4">
        {useRecovery ? (
          <Input
            label="Recovery code"
            name="code"
            type="text"
            inputMode="text"
            autoComplete="one-time-code"
            autoFocus
            required
            maxLength={9}
          />
        ) : (
          <OtpInput value={code} onChange={setCode} name="code" autoFocus />
        )}
        <Button
          type="submit"
          loading={pending}
          disabled={!useRecovery && !/^\d{6}$/.test(code)}
          className="w-full"
        >
          Verify
        </Button>
      </form>

      <button
        type="button"
        onClick={() => setUseRecovery((current) => !current)}
        className="mt-4 text-sm text-secondary underline hover:text-primary"
      >
        {useRecovery ? "Use my authenticator app instead" : "Use a recovery code instead"}
      </button>

      <form action={signOutAction} className="mt-6 border-t border-border pt-4">
        <button type="submit" className="text-sm text-secondary underline hover:text-primary">
          Sign out
        </button>
      </form>
    </div>
  );
}
