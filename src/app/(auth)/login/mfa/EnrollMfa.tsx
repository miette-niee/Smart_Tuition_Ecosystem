"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmTotpEnrollment, finishTotpEnrollment } from "@/services/actions/mfa";
import { Button } from "@/components/ui/Button";
import { OtpInput } from "@/components/ui/OtpInput";
import { CopyField } from "@/components/ui/CopyField";
import { ErrorState } from "@/components/ui/EmptyState";

export function EnrollMfa({ secret, qrDataUrl }: { secret: string; qrDataUrl: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isFinishing, startFinishTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [ticket, setTicket] = useState("");
  const [saved, setSaved] = useState(false);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await confirmTotpEnrollment(secret, code);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setTicket(result.ticket);
      setRecoveryCodes(result.recoveryCodes);
    });
  }

  function handleContinue() {
    setError(null);
    startFinishTransition(async () => {
      const result = await finishTotpEnrollment(ticket);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/");
    });
  }

  if (recoveryCodes) {
    return (
      <div>
        <h1 className="text-lg text-primary">Save Your Recovery Codes</h1>
        <p className="mt-1 text-sm text-secondary">
          Each one signs you in once if you ever lose access to your authenticator
          app. They won&apos;t be shown again — save them somewhere safe before
          continuing.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-border bg-surface p-4 font-mono text-sm text-primary">
          {recoveryCodes.map((rc) => (
            <span key={rc}>{rc}</span>
          ))}
        </div>

        <div className="mt-3">
          <CopyField label="All recovery codes" value={recoveryCodes.join("\n")} />
        </div>

        <label className="mt-4 flex min-h-9 cursor-pointer items-center gap-2 text-sm text-primary">
          <input
            type="checkbox"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
            className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
          />
          I&apos;ve saved these codes
        </label>

        {error && <ErrorState className="mt-4" title="Could Not Finish Setting This Up" description={error} />}

        <Button
          type="button"
          className="mt-4 w-full"
          disabled={!saved}
          loading={isFinishing}
          onClick={handleContinue}
        >
          Continue
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-lg text-primary">Set Up Your Authenticator</h1>
      <p className="mt-1 text-sm text-secondary">
        Scan this with Google Authenticator, Microsoft Authenticator, Authy, or
        any other authenticator app, then enter the 6-digit code it shows.
      </p>

      <img
        src={qrDataUrl}
        alt="Scan with your authenticator app"
        width={200}
        height={200}
        className="mx-auto mt-4 rounded-lg border border-border"
      />

      <div className="mt-3">
        <CopyField label="Can't scan it? Enter this key manually" value={secret} />
      </div>

      {error && <ErrorState className="mt-4" title="Could Not Confirm That" description={error} />}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <OtpInput value={code} onChange={setCode} autoFocus />
        <Button type="submit" loading={isPending} disabled={!/^\d{6}$/.test(code)} className="w-full">
          Confirm
        </Button>
      </form>

      <form action="/api/auth/sign-out" method="post" className="mt-6 border-t border-border pt-4">
        <button type="submit" className="text-sm text-secondary underline hover:text-primary">
          Sign out
        </button>
      </form>
    </div>
  );
}
