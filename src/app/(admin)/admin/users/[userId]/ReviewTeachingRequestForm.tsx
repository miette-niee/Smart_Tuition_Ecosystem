"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { reviewTeachingRequest } from "@/services/actions/teaching";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/services/actions/result";

export function ReviewTeachingRequestForm({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState(reviewTeachingRequest, null);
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
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />

      {rejecting && (
        <Textarea
          label="Note (Optional)"
          name="reviewNote"
          autoFocus
          hint="The tutor sees this."
        />
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {rejecting ? (
          <>
            <Button
              type="submit"
              name="decision"
              value="REJECTED"
              variant="danger"
              icon={X}
              size="sm"
              loading={pending}
            >
              Confirm Rejection
            </Button>
            <Button
              type="button"
              variant="ghostDanger"
              size="sm"
              onClick={() => setRejecting(false)}
            >
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button
              type="submit"
              name="decision"
              value="APPROVED"
              variant="success"
              icon={Check}
              size="sm"
              loading={pending}
            >
              Approve
            </Button>
            <Button
              type="button"
              variant="danger"
              icon={X}
              size="sm"
              onClick={() => setRejecting(true)}
            >
              Reject
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
