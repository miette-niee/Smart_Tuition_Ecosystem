"use client";

import { Plus } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select } from "@/components/ui/Select";
import { setDriverAvailability } from "@/services/actions/transport";
import { DAY_OPTIONS } from "@/lib/format";

export function AvailabilityForm() {
  return (
    <ActionForm
      action={setDriverAvailability}
      submitLabel="Add Slot"
      submitIcon={Plus}
      submitVariant="success"
      errorTitle="Could not add the slot"
      requireDirty
    >
      {({ fieldErrors }) => (
        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Day"
            name="dayOfWeek"
            options={DAY_OPTIONS}
            defaultValue="1"
            required
            error={fieldErrors?.dayOfWeek}
          />
          <DatePicker
            mode="time"
            label="From"
            name="startTime"
            defaultValue="14:00"
            required
            error={fieldErrors?.startTime}
          />
          <DatePicker
            mode="time"
            label="To"
            name="endTime"
            defaultValue="20:00"
            required
            error={fieldErrors?.endTime}
          />
        </div>
      )}
    </ActionForm>
  );
}
