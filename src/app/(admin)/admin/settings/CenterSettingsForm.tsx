"use client";

import { useState } from "react";
import { Check, Unlock } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Input } from "@/components/ui/Input";
import { DatePicker } from "@/components/ui/DatePicker";
import { Button } from "@/components/ui/Button";
import { updateCenterSettings } from "@/services/actions/admin";

export function CenterSettingsForm({
  values,
}: {
  values: Record<string, string>;
}) {
  const [nameLocked, setNameLocked] = useState(true);

  const coordinates =
    values.center_lat && values.center_lng
      ? `${values.center_lat}, ${values.center_lng}`
      : "";

  return (
    <ActionForm
      action={updateCenterSettings}
      submitLabel="Save"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save those settings"
      requireDirty
    >
      {({ fieldErrors }) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="center_name" className="text-sm font-medium text-primary">
              Center Name
            </label>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  id="center_name"
                  name={nameLocked ? undefined : "center_name"}
                  defaultValue={values.center_name ?? ""}
                  readOnly={nameLocked}
                />
              </div>
              {nameLocked ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  icon={Unlock}
                  onClick={() => setNameLocked(false)}
                >
                  Unlock
                </Button>
              ) : (
                <input type="hidden" name="center_name" value={values.center_name ?? ""} />
              )}
            </div>
            <p className="text-xs text-secondary">
              {nameLocked
                ? "Locked to avoid an accidental rename. Unlock to change it."
                : "Shown on every invoice and notice the center sends."}
            </p>
          </div>

          <div />

          <Input
            label="Center Phone"
            name="center_phone"
            defaultValue={values.center_phone ?? ""}
            hint="Shown on every invoice's footer."
          />
          <Input
            label="Center Email"
            name="center_email"
            type="email"
            defaultValue={values.center_email ?? ""}
            hint="Shown on every invoice's footer."
          />
          <div className="sm:col-span-2">
            <Input
              label="Center Address"
              name="center_address"
              defaultValue={values.center_address ?? ""}
              hint="Shown on every invoice's footer."
            />
          </div>

          <DatePicker
            label="Term Start"
            name="term_start"
            defaultValue={values.term_start ?? ""}
            hint="Not read by any feature yet — kept for reports that group by term."
          />
          <DatePicker
            label="Term End"
            name="term_end"
            defaultValue={values.term_end ?? ""}
            hint="Same as Term Start: recorded, not yet acted on anywhere."
          />

          <Input
            label="Center Coordinates"
            name="center_coordinates"
            defaultValue={coordinates}
            error={fieldErrors?.center_coordinates}
            hint='"latitude, longitude", e.g. 3.1390, 101.6869 — used by self check-in’s location check and, if no Waze link is set below, to build one.'
          />

          <div className="sm:col-span-2">
            <Input
              label="Waze Link"
              name="center_waze_link"
              defaultValue={values.center_waze_link ?? ""}
              hint="Paste a Waze share link for the center. If set, the Navigate button everyone sees opens this directly instead of the coordinates above."
            />
          </div>

          <Input
            label="Check-In Radius (Metres)"
            name="checkin_radius_m"
            type="number"
            min={0}
            step="1"
            defaultValue={values.checkin_radius_m ?? ""}
            hint="How close a student or tutor must be to self check in. Self check-in stays off until coordinates and this are both set."
          />
          <Input
            label="Leave Warning Threshold (Days)"
            name="leave_days_warning_threshold"
            type="number"
            min={0}
            step="1"
            defaultValue={values.leave_days_warning_threshold ?? ""}
            hint="Staff who have taken more than this many leave days this year are flagged on Cover and Leave Patterns."
          />
        </div>
      )}
    </ActionForm>
  );
}
