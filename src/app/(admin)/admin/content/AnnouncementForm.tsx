"use client";

import { Megaphone } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";

const AUDIENCES = [
  { value: "ALL", label: "Everybody" },
  { value: "STUDENT", label: "Students" },
  { value: "PARENT", label: "Parents" },
  { value: "TUTOR", label: "Tutors" },
  { value: "DRIVER", label: "Drivers" },
  { value: "ADMIN", label: "Center staff" },
  { value: "SYSTEM_ADMIN", label: "System Admins" },
];

export function AnnouncementForm({
  action,
}: {
  action: (
    prev: import("@/services/actions/result").ActionResult | null,
    formData: FormData,
  ) => Promise<import("@/services/actions/result").ActionResult>;
}) {
  return (
    <ActionForm
      action={action}
      submitLabel="Post Notice"
      submitIcon={Megaphone}
      submitVariant="success"
      errorTitle="Could not post the notice"
      resetOnSuccess
    >
      {({ fieldErrors }) => (
        <>
          <Input
            label="Title"
            name="title"
            required
            error={fieldErrors?.title}
          />
          <Textarea
            label="Notice"
            name="body"
            rows={3}
            required
            error={fieldErrors?.body}
          />

          <fieldset>
            <legend className="text-sm font-medium text-primary">
              Who Sees This
            </legend>
            {fieldErrors?.audiences && (
              <p className="mt-1 text-sm text-error">{fieldErrors.audiences}</p>
            )}
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {AUDIENCES.map((audience) => (
                <label
                  key={audience.value}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-sm text-primary transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                >
                  <input
                    type="checkbox"
                    name="audiences"
                    value={audience.value}
                    defaultChecked={audience.value === "ALL"}
                    className="h-4 w-4 accent-[var(--color-action)]"
                  />
                  {audience.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Urgency"
              name="tone"
              defaultValue="INFO"
              options={[
                { value: "INFO", label: "Information" },
                { value: "WARNING", label: "Needs attention" },
                { value: "URGENT", label: "Urgent" },
              ]}
              hint="Urgent notices are outlined in red on every dashboard."
            />
            <DatePicker
              label="Take Down After"
              name="expiresAt"
              hint="Leave blank to keep it up until you remove it."
            />
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-primary">
            <input
              type="checkbox"
              name="isPinned"
              className="h-4 w-4 accent-[var(--color-action)]"
            />
            Pin to the top of the notice board
          </label>
        </>
      )}
    </ActionForm>
  );
}
