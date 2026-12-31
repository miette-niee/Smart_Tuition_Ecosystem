"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { reviewSchoolTestResult } from "@/services/actions/coursework";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/services/actions/result";

export function ReviewSchoolResultForm({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState(reviewSchoolTestResult, null);
  const [rejecting, setRejecting] = useState(false);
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

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />

      {rejecting ? (
        <>
          <Textarea
            label="Reason for Rejecting"
            name="reviewNote"
            autoFocus
            hint="The student sees this — say what doesn't match."
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" name="decision" value="REJECTED" variant="danger" icon={X} loading={pending}>
              Confirm Rejection
            </Button>
            <Button type="button" variant="ghostDanger" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" name="decision" value="APPROVED" variant="success" size="sm" icon={Check} loading={pending}>
            Approve
          </Button>
          <Button type="button" variant="danger" size="sm" icon={X} onClick={() => setRejecting(true)}>
            Reject
          </Button>
        </div>
      )}
    </form>
  );
}
