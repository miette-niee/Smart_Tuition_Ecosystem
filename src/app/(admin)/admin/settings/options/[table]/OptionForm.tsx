"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { saveLookupOption } from "@/services/actions/admin";

export interface OptionDraft {
  id: string;
  code: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
}

export function OptionForm({
  table,
  option,
}: {
  table: string;
  option?: OptionDraft;
}) {
  const step: FormStep = {
    id: "option",
    title: option ? "Edit Option" : "New Option",
    description:
      "The code is what the app stores; the label is what everyone reads.",
    fields: ["code", "label", "sortOrder"],
    requiredFields: { code: "a code", label: "a label" },
    render: ({ fieldErrors }) => (
      <>
        <input type="hidden" name="table" value={table} />
        {option && <input type="hidden" name="id" value={option.id} />}

        <Input
          label="Code"
          name="code"
          defaultValue={option?.code}
          required
          error={fieldErrors?.code}
          hint="Upper case, no spaces — e.g. BANK_TRANSFER. Not shown to users."
        />
        <Input
          label="Label"
          name="label"
          defaultValue={option?.label}
          required
          error={fieldErrors?.label}
          hint="What appears in the dropdown."
        />
        <Input
          label="Sort Order"
          name="sortOrder"
          type="number"
          min={0}
          defaultValue={option?.sortOrder ?? 0}
          hint="Lower numbers come first."
        />
        <label className="flex min-h-11 items-center gap-2 text-sm text-primary">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={option?.isActive ?? true}
            className="h-4 w-4"
          />
          Offer this option on new records
        </label>
        <p className="text-sm text-secondary">
          Turning it off hides it from dropdowns without touching the records
          that already use it.
        </p>
      </>
    ),
  };

  return (
    <StepForm
      action={saveLookupOption}
      steps={[step]}
      submitLabel={option ? "Save Option" : "Add Option"}
      submitIcon={option ? Check : undefined}
      submitVariant="success"
      title="Could not save the option"
      requireDirty={Boolean(option)}
      onCancel={
        <Link href="/admin/settings">
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    />
  );
}
