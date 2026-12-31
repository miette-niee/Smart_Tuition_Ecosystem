"use client";

import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Input, Textarea } from "@/components/ui/Input";
import { gradeSubmission } from "@/services/actions/coursework";

export function GradeQuizForm({
  submissionId,
  maxScore,
  score,
  feedback,
}: {
  submissionId: string;
  maxScore: number;
  score: number | null;
  feedback: string | null;
}) {
  return (
    <ActionForm
      action={gradeSubmission}
      submitLabel="Confirm Score"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save the grade"
      requireDirty
    >
      {({ fieldErrors }) => (
        <>
          <input type="hidden" name="submissionId" value={submissionId} />
          <Input
            label={`Score (out of ${maxScore})`}
            name="score"
            type="number"
            min={0}
            max={maxScore}
            defaultValue={score ?? undefined}
            required
            hint={score != null ? `Auto-marked as ${score}/${maxScore}. Override if needed.` : undefined}
            error={fieldErrors?.score}
          />
          <Textarea
            label="Feedback"
            name="feedback"
            rows={3}
            defaultValue={feedback ?? ""}
            hint="The student sees this."
          />
        </>
      )}
    </ActionForm>
  );
}
