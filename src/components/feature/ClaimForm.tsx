"use client";

import { ActionForm } from "@/components/feature/ActionForm";
import { ClaimCategoryPicker } from "@/components/feature/ClaimCategoryPicker";
import { ClaimAttachmentField } from "@/components/feature/ClaimAttachmentField";
import { Input, Textarea } from "@/components/ui/Input";
import { submitClaim } from "@/services/actions/claims";

export function ClaimForm() {
  return (
    <ActionForm
      action={submitClaim}
      submitLabel="Submit Claim"
      submitVariant="success"
      errorTitle="Could not submit the claim"
      resetOnSuccess
      requiredFields={{ categories: "a category", amount: "how much you spent", description: "a short explanation" }}
    >
      {({ fieldErrors }) => (
        <>
          <ClaimCategoryPicker error={fieldErrors?.categories} />
          <Input
            label="Amount (RM)"
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            error={fieldErrors?.amount}
          />
          <Textarea
            label="Explanation"
            name="description"
            required
            hint="What it was for and when — the admin sees this when deciding."
            error={fieldErrors?.description}
          />
          <ClaimAttachmentField error={fieldErrors?.attachments} />
        </>
      )}
    </ActionForm>
  );
}
