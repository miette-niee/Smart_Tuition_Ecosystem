"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { reviewMCApplication } from "@/services/actions/mc";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/cn";
import { useActionResult } from "@/lib/useActionResult";

type OpenModal = "reject" | "approveAnyway" | null;

export function ReviewMCForm({
  id,
  compact = false,
}: {
  id: string;
  compact?: boolean;
}) {
  const [openModal, setOpenModal] = useState<OpenModal>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [allowUncovered, setAllowUncovered] = useState(false);
  const [state, formAction, pending] = useActionResult(reviewMCApplication, {
    onSuccess: () => setOpenModal(null),
    onError: (result) => {
      if (result.fieldErrors?.reviewNote) setOpenModal("reject");
      else if (result.fieldErrors?.allowUncovered) setOpenModal("approveAnyway");
    },
  });

  return (
    <>
      <div className={cn("flex flex-wrap items-center gap-2", compact && "justify-end")}>
        <form action={formAction}>
          <input type="hidden" name="id" value={id} />
          <Button
            type="submit"
            name="decision"
            value="APPROVED"
            variant="success"
            icon={Check}
            size={compact ? "sm" : "md"}
            loading={pending}
          >
            Approve
          </Button>
        </form>
        <Button
          type="button"
          variant="danger"
          icon={X}
          size={compact ? "sm" : "md"}
          onClick={() => setOpenModal("reject")}
        >
          Reject
        </Button>
      </div>

      <Modal open={openModal === "reject"} onClose={() => setOpenModal(null)} title="Reject Application">
        <form action={formAction} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={id} />
          <Textarea
            label="Reason for Rejecting"
            name="reviewNote"
            autoFocus
            required
            rows={3}
            value={reviewNote}
            onChange={(event) => setReviewNote(event.target.value)}
            error={state && !state.ok ? state.fieldErrors?.reviewNote : undefined}
            hint="The applicant sees this. A sentence is enough."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghostDanger" onClick={() => setOpenModal(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              name="decision"
              value="REJECTED"
              variant="danger"
              icon={X}
              loading={pending}
              disabled={!reviewNote.trim()}
            >
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={openModal === "approveAnyway"}
        onClose={() => setOpenModal(null)}
        title="No Replacement Arranged"
      >
        <form action={formAction} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={id} />
          <p className="text-sm text-primary">
            {state && !state.ok ? state.error : "A class in that window has no replacement arranged."}
          </p>
          <label className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-surface p-3 text-sm text-primary">
            <input
              type="checkbox"
              name="allowUncovered"
              className="mt-0.5 h-4 w-4"
              checked={allowUncovered}
              onChange={(event) => setAllowUncovered(event.target.checked)}
            />
            <span>
              Approve anyway, without a replacement arranged.
              <span className="mt-0.5 block text-xs text-secondary">
                Use for a hospitalisation or emergency. Assign cover from Cover
                and Patterns straight afterwards.
              </span>
            </span>
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghostDanger"
              onClick={() => {
                setOpenModal(null);
                setAllowUncovered(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              name="decision"
              value="APPROVED"
              variant="success"
              icon={Check}
              loading={pending}
              disabled={!allowUncovered}
            >
              Approve Anyway
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
