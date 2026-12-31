"use client";

import { useState } from "react";
import { Clock, Repeat, User } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Input";
import { requestClassChange } from "@/services/actions/classChange";
import { DAY_NAMES, formatTimeRange } from "@/lib/format";
import { useActionResult } from "@/lib/useActionResult";

interface SlotInfo {
  dayOfWeek: number;
  startTime: number;
  endTime: number;
  tutorName: string;
}

function SlotLine({ slot }: { slot: SlotInfo }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
      <span className="flex items-center gap-1">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {DAY_NAMES[slot.dayOfWeek]} {formatTimeRange(slot.startTime, slot.endTime)}
      </span>
      <span className="flex items-center gap-1">
        <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {slot.tutorName}
      </span>
    </span>
  );
}

export function RequestChangeButton({
  fromCourseOfferingId,
  toCourseOfferingId,
  toSubjectName,
  from,
  to,
  extraFields = {},
}: {
  fromCourseOfferingId: string;
  toCourseOfferingId: string;
  toSubjectName: string;
  from: SlotInfo;
  to: SlotInfo;
  extraFields?: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionResult(requestClassChange, {
    onSuccess: () => {
      setOpen(false);
      setReason("");
    },
  });

  return (
    <>
      <Button type="button" variant="secondary" size="sm" icon={Repeat} onClick={() => setOpen(true)}>
        Change
      </Button>

      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          setReason("");
        }}
        title="Request Class Change"
      >
        <form action={formAction} className="flex flex-col gap-3">
          <input type="hidden" name="fromCourseOfferingId" value={fromCourseOfferingId} />
          <input type="hidden" name="toCourseOfferingId" value={toCourseOfferingId} />
          {Object.entries(extraFields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <p className="text-sm text-secondary">
            {`Move to this ${toSubjectName} slot instead. An admin reviews this against the timetable — the class only moves once it's approved.`}
          </p>
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-secondary">From</span>
              <div className="text-secondary line-through decoration-error/60">
                <SlotLine slot={from} />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-secondary">To</span>
              <SlotLine slot={to} />
            </div>
          </div>
          <Textarea
            label="Reason"
            name="reason"
            required
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            error={state && !state.ok ? state.fieldErrors?.reason : undefined}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghostDanger"
              onClick={() => {
                setOpen(false);
                setReason("");
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="success" loading={pending} disabled={!reason.trim()}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
