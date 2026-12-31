"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Textarea } from "@/components/ui/Input";
import { submitHomework } from "@/services/actions/coursework";

export function SubmitHomeworkForm({
  homeworkId,
  hasFile,
  initialNote,
}: {
  homeworkId: string;
  hasFile: boolean;
  initialNote: string;
}) {
  const [note, setNote] = useState(initialNote);
  const hasNote = note.trim().length > 0;

  return (
    <ActionForm
      action={submitHomework}
      submitLabel="Submit"
      submitIcon={Send}
      submitVariant="success"
      errorTitle="Could not submit that"
      extraValid={hasFile || hasNote}
    >
      <input type="hidden" name="homeworkId" value={homeworkId} />
      <Textarea
        label="Note (Optional)"
        name="note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        hint={
          hasFile || hasNote
            ? undefined
            : "Attach a file above, or write something here, before submitting."
        }
      />
    </ActionForm>
  );
}
