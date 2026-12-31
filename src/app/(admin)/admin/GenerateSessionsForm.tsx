"use client";

import { CalendarPlus } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Select } from "@/components/ui/Select";
import { generateSessionsForWeek } from "@/services/actions/timetable";

export function GenerateSessionsForm() {
  return (
    <ActionForm
      action={generateSessionsForWeek}
      submitLabel="Generate Sessions"
      submitIcon={CalendarPlus}
      errorTitle="Could not generate sessions"
    >
      <Select
        label="How Far Ahead"
        name="weeks"
        defaultValue="4"
        options={[
          { value: "1", label: "1 week" },
          { value: "2", label: "2 weeks" },
          { value: "4", label: "4 weeks" },
          { value: "8", label: "8 weeks" },
        ]}
        hint="Safe to re-run — existing sessions are left alone."
      />
    </ActionForm>
  );
}
