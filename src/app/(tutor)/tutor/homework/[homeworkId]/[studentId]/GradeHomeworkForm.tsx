"use client";

import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Input, Textarea } from "@/components/ui/Input";
import { gradeHomeworkSubmission } from "@/services/actions/coursework";

export function GradeHomeworkForm({
  submissionId,
  maxScore,
  score,
  feedback,
}: {
  submissionId: string;
  maxScore: number | null;
  score: number | null;
  feedback: string | null;
}) {
  return (
    <ActionForm
      action={gradeHomeworkSubmission}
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
            label={maxScore != null ? `Score (out of ${maxScore})` : "Score"}
            name="score"
            type="number"
            min={0}
            max={maxScore ?? undefined}
            defaultValue={score ?? undefined}
            required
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
