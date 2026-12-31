"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { adminUnbindTotp } from "@/services/actions/mfa";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/services/actions/result";

export function AdminMfaCard({ userId, enabled }: { userId: string; enabled: boolean }) {
  const [state, formAction, pending] = useActionState(adminUnbindTotp, null);
  const [confirming, setConfirming] = useState(false);
  const toast = useToast();
  const lastHandled = useRef<ActionResult | null>(null);

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    if (state.ok) {
      if (state.message) toast(state.message, "success");
    } else {
      toast(state.error, "error");
    }
  }, [state, toast]);

  const currentlyEnabled = enabled;

  return (
    <Card>
      <CardHeader title="Security" />
      <CardBody className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-primary">Authenticator App</p>
            <p className="text-xs text-secondary">
              {currentlyEnabled ? "Set up on this account." : "Not set up."}
            </p>
          </div>
          <Badge tone={currentlyEnabled ? "success" : "neutral"}>
            {currentlyEnabled ? "Enabled" : "Not set up"}
          </Badge>
        </div>

        {currentlyEnabled && (
          <form action={formAction} className="flex flex-col gap-2">
            <input type="hidden" name="userId" value={userId} />
            {confirming ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-40 flex-1 text-xs text-secondary">
                  They&apos;ll set up a new authenticator the next time they sign in.
                </p>
                <Button type="submit" variant="danger" size="sm" loading={pending}>
                  Confirm Unbind
                </Button>
                <Button
                  type="button"
                  variant="ghostDanger"
                  size="sm"
                  onClick={() => setConfirming(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="self-start"
                onClick={() => setConfirming(true)}
              >
                Unbind Authenticator
              </Button>
            )}
          </form>
        )}
      </CardBody>
    </Card>
  );
}
