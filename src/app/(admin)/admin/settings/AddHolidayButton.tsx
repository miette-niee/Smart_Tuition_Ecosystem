"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DatePicker } from "@/components/ui/DatePicker";
import { Modal } from "@/components/ui/Modal";
import { createHoliday } from "@/services/actions/admin";
import { cn } from "@/lib/cn";
import { fieldErrorsOf, useActionResult } from "@/lib/useActionResult";

type HolidayType = "PUBLIC_HOLIDAY" | "CENTER_CLOSURE";

export function AddHolidayButton() {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");
  const [type, setType] = useState<HolidayType>("PUBLIC_HOLIDAY");
  const [state, formAction, pending] = useActionResult(createHoliday, {
    onSuccess: () => {
      setOpen(false);
      setDate("");
      setLabel("");
      setType("PUBLIC_HOLIDAY");
    },
  });
  const formId = useId();

  const fieldErrors = fieldErrorsOf(state);
  const canSubmit = date.trim().length > 0 && label.trim().length > 0;

  return (
    <>
      <Button type="button" variant="success" size="sm" icon={Plus} onClick={() => setOpen(true)}>
        Add Holiday
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add Holiday"
        description="Closes the center for the whole day — Replacement Class requests can't be proposed for it."
        footer={
          <>
            <Button type="button" variant="ghostDanger" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="success" loading={pending} disabled={!canSubmit}>
              Add Holiday
            </Button>
          </>
        }
      >
        <form id={formId} action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-primary">Type</span>
            <div className="flex flex-col gap-2">
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm",
                  type === "PUBLIC_HOLIDAY" ? "border-secondary bg-surface" : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="type"
                  value="PUBLIC_HOLIDAY"
                  checked={type === "PUBLIC_HOLIDAY"}
                  onChange={() => setType("PUBLIC_HOLIDAY")}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-action)]"
                />
                <span>
                  <span className="block font-medium text-primary">Public Holiday</span>
                  <span className="block text-xs text-secondary">
                    Known in advance — nothing on the timetable that day needs a replacement.
                  </span>
                </span>
              </label>
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm",
                  type === "CENTER_CLOSURE" ? "border-secondary bg-surface" : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="type"
                  value="CENTER_CLOSURE"
                  checked={type === "CENTER_CLOSURE"}
                  onChange={() => setType("CENTER_CLOSURE")}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-action)]"
                />
                <span>
                  <span className="block font-medium text-primary">Center Closure</span>
                  <span className="block text-xs text-secondary">
                    Unplanned — e.g. reconstruction. Cancels every class session that day and lets
                    the affected tutor propose a replacement.
                  </span>
                </span>
              </label>
            </div>
          </div>
          <DatePicker
            label="Date"
            name="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
            error={fieldErrors?.date}
          />
          <Input
            label="Occasion"
            name="label"
            required
            placeholder={type === "CENTER_CLOSURE" ? "e.g. Classroom Reconstruction" : "e.g. Hari Raya"}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            error={fieldErrors?.label}
          />
        </form>
      </Modal>
    </>
  );
}
