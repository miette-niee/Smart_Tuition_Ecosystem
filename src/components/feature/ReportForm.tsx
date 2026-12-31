"use client";

import { ActionForm } from "@/components/feature/ActionForm";
import { ReportAttachmentField } from "@/components/feature/ReportAttachmentField";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Input";
import { submitAppReport } from "@/services/actions/reports";
import { REPORT_CATEGORIES } from "@/models/validation/schemas";

export function ReportForm({ returnTo }: { returnTo: string }) {
  return (
    <ActionForm
      action={submitAppReport}
      submitLabel="Send Report"
      submitVariant="success"
      errorTitle="Could not send the report"
      requiredFields={{ category: "a category", description: "what happened" }}
    >
      {({ fieldErrors }) => (
        <>
          <input type="hidden" name="returnTo" value={returnTo} />
          <Select
            label="What kind of issue?"
            name="category"
            required
            placeholder="Choose the kind of issue"
            options={REPORT_CATEGORIES.map(({ value, label }) => ({ value, label }))}
            error={fieldErrors?.category}
          />
          <Textarea
            label="Describe what happened"
            name="description"
            required
            hint="What you were doing, what you expected, and what happened instead."
            error={fieldErrors?.description}
          />
          <ReportAttachmentField error={fieldErrors?.attachment} />
        </>
      )}
    </ActionForm>
  );
}
