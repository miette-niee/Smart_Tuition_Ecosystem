"use client";

import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Select } from "@/components/ui/Select";
import { AI_MODEL_OPTIONS, type AiModelId } from "@/lib/ai-models";
import { updateAiDefaultModel } from "@/services/actions/admin";

export function AiDefaultModelForm({ model }: { model: AiModelId }) {
  return (
    <ActionForm
      action={updateAiDefaultModel}
      submitLabel="Save"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save the default model"
      requireDirty
    >
      <Select
        label="Default Model"
        name="model"
        defaultValue={model}
        options={AI_MODEL_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
        hint="Used by every AI feature — the Admin AI Assistant and the student learning assistant alike."
      />
    </ActionForm>
  );
}
