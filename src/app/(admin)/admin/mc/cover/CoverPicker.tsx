"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { ActionForm } from "@/components/feature/ActionForm";
import { assignCover } from "@/services/actions/mc";
import type { CoverGap } from "@/services/queries/cover";

export function CoverPicker({
  gap,
}: {
  gap: Pick<CoverGap, "id" | "assigned" | "coverTutorId" | "candidates">;
}) {
  const [choice, setChoice] = useState(gap.coverTutorId ?? "");

  const options = [
    { value: "", label: gap.assigned ? "— Clear cover —" : "Choose a tutor" },
    ...gap.candidates.map((candidate) => ({
      value: candidate.id,
      label: candidate.free
        ? candidate.teachesSubject
          ? `${candidate.name} — teaches this subject`
          : candidate.name
        : `${candidate.name} — busy at this time`,
      disabled: !candidate.free,
    })),
  ];

  return (
    <ActionForm
      action={assignCover}
      submitLabel={gap.assigned ? "Update Cover" : "Assign Cover"}
      submitIcon={Check}
      submitVariant="success"
      errorTitle="Could not assign cover"
      className="sm:flex-row sm:items-end"
      requireDirty
    >
      <input type="hidden" name="coverId" value={gap.id} />
      <div className="min-w-0 flex-1">
        <Select
          label="Covering Tutor"
          name="coverTutorId"
          value={choice}
          onChange={(event) => setChoice(event.target.value)}
          options={options}
        />
      </div>
    </ActionForm>
  );
}

export function NobodyFree() {
  return (
    <div className="rounded-lg border border-error/25 bg-error-surface p-3">
      <p className="text-sm font-medium text-error">Nobody is free</p>
      <p className="mt-1 text-sm text-primary">
        Every other tutor already teaches at this hour. Cancel the session and
        raise a replacement class instead.
      </p>
      <div className="mt-2">
        <Button variant="secondary" size="sm" disabled>
          Cancel session — from the tutor&apos;s timetable
        </Button>
      </div>
    </div>
  );
}
