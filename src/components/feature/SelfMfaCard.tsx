"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { unbindOwnTotp } from "@/services/actions/mfa";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Field, controlClasses, controlErrorClasses } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/services/actions/result";

export function SelfMfaCard({ enabled }: { enabled: boolean }) {
  const [state, formAction, pending] = useActionState(unbindOwnTotp, null);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const toast = useToast();
  const lastHandled = useRef<ActionResult | null>(null);

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    if (state.ok && state.message) toast(state.message, "success");
  }, [state, toast]);

  return (
    <Card>
      <CardHeader title="Security" />
      <CardBody className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-primary">Authenticator App</p>
            <p className="text-xs text-secondary">
              {enabled ? "Set up on your account." : "Not set up."}
            </p>
          </div>
          <Badge tone={enabled ? "success" : "neutral"}>
            {enabled ? "Enabled" : "Not set up"}
          </Badge>
        </div>

        {enabled ? (
          <form action={formAction} className="flex flex-col gap-3">
            {confirming ? (
              <>
                <Field
                  label="Confirm Your Password"
                  htmlFor="mfa-unbind-password"
                  required
                  error={state && !state.ok ? state.fieldErrors?.password : undefined}
                >
                  <input
                    id="mfa-unbind-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={cn(
                      controlClasses,
                      state && !state.ok && state.fieldErrors?.password && controlErrorClasses,
                    )}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="submit"
                    variant="danger"
                    size="sm"
                    loading={pending}
                    disabled={!password}
                  >
                    Confirm Removal
                  </Button>
                  <Button
                    type="button"
                    variant="ghostDanger"
                    size="sm"
                    onClick={() => {
                      setConfirming(false);
                      setPassword("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="self-start"
                onClick={() => setConfirming(true)}
              >
                Remove Authenticator
              </Button>
            )}
          </form>
        ) : (
          <Link href="/login/setup-mfa">
            <Button type="button" variant="secondary" size="sm">
              Set Up Authenticator
            </Button>
          </Link>
        )}
      </CardBody>
    </Card>
  );
}
