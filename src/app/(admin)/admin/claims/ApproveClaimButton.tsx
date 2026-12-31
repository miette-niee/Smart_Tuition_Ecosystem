"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { reviewClaim } from "@/services/actions/claims";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { formatMoney } from "@/lib/format";
import type { ActionResult } from "@/services/actions/result";

export function ApproveClaimButton({
  claimId,
  applicantName,
  amount,
}: {
  claimId: string;
  applicantName: string;
  amount: number;
}) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(reviewClaim, null);
  const toast = useToast();
  const lastHandled = useRef<ActionResult | null>(null);
  const [open, setOpen] = useState(false);
  const formId = `approve-claim-${claimId}`;

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    queueMicrotask(() => {
      if (state.ok) {
        setOpen(false);
        if (state.message) toast(state.message, "success");
      } else {
        toast(state.error, "error");
      }
    });
  }, [state, toast]);

  return (
    <>
      <Button type="button" variant="success" size="sm" icon={Check} onClick={() => setOpen(true)}>
        Approve
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Approve This Claim?"
        description={`From ${applicantName} — requested ${formatMoney(amount)}. Lower the amount below to pay only part of it, or leave it as-is to approve in full.`}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="success" loading={pending}>
              Approve
            </Button>
          </>
        }
      >
        <form id={formId} action={formAction} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={claimId} />
          <input type="hidden" name="decision" value="APPROVED" />
          <Input
            label="Approved amount (RM)"
            name="approvedAmount"
            type="number"
            min={0.01}
            max={amount}
            step="0.01"
            defaultValue={amount}
            hint={`Up to the requested ${formatMoney(amount)}.`}
            error={state && !state.ok ? state.error : undefined}
          />
        </form>
      </Modal>
    </>
  );
}
