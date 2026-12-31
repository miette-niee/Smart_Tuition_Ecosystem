"use client";

import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Textarea } from "@/components/ui/Input";
import { InfoHint } from "@/components/ui/InfoHint";
import { updateStudentNotes } from "@/services/actions/tutor";

export function StudentNotesForm({
  studentId,
  studentNote,
  parentNote,
}: {
  studentId: string;
  studentNote: string;
  parentNote: string;
}) {
  return (
    <ActionForm
      action={updateStudentNotes}
      submitLabel="Save Notes"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save that"
      requireDirty
    >
      <input type="hidden" name="studentId" value={studentId} />
      <div className="flex flex-col gap-4">
        <Textarea
          label={
            <span className="inline-flex items-center gap-1">
              Note for Student
              <InfoHint label="Who sees this" text="Shown on the student's own dashboard." />
            </span>
          }
          name="tutorNoteForStudent"
          defaultValue={studentNote}
          rows={3}
        />
        <Textarea
          label={
            <span className="inline-flex items-center gap-1">
              Note for Parent
              <InfoHint label="Who sees this" text="Shown on the parent's Progress page for this child." />
            </span>
          }
          name="tutorNoteForParent"
          defaultValue={parentNote}
          rows={3}
        />
      </div>
    </ActionForm>
  );
}
