"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { controlClasses } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { createSubject } from "@/services/actions/admin";
import { blockNonDecimalKey, sanitizeDecimalInput } from "@/lib/decimal-input";

export function SubjectForm({
  gradeLevelOptions,
  onSuccess,
  onCancel,
}: {
  gradeLevelOptions: { id: string; label: string }[];
  onSuccess?: () => void;
  onCancel?: () => void;
}) {
  const [checked, setChecked] = useState<string[]>([]);

  function toggle(id: string) {
    setChecked((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  return (
    <ActionForm
      action={createSubject}
      submitLabel="Add Subject"
      submitIcon={Plus}
      submitVariant="success"
      errorTitle="Could not add the subject"
      resetOnSuccess
      onSuccess={() => {
        setChecked([]);
        onSuccess?.();
      }}
      requiredFields={{ name: "a subject name", baseCode: "a base code" }}
      extraValid={checked.length > 0}
      footer={
        onCancel && (
          <Button type="button" variant="ghostDanger" onClick={onCancel}>
            Cancel
          </Button>
        )
      }
    >
      {({ fieldErrors }) => (
        <>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <Input
              label="Subject"
              name="name"
              required
              error={fieldErrors?.name}
            />
            <Input
              label="Base Code"
              name="baseCode"
              hint="A level suffix is added automatically — MATH becomes MATH-F4, MATH-F5..."
              required
              error={fieldErrors?.baseCode}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-primary">
              Standards<span className="text-error"> *</span>
            </span>
            {fieldErrors?.gradeLevelIds && (
              <p className="text-xs text-error">{fieldErrors.gradeLevelIds}</p>
            )}
            <ul className="grid gap-2 sm:grid-cols-2">
              {gradeLevelOptions.map((level) => {
                const isChecked = checked.includes(level.id);
                return (
                  <li key={level.id}>
                    <label
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-lg border p-3 text-sm transition",
                        isChecked
                          ? "border-secondary bg-surface text-primary"
                          : "cursor-pointer border-border text-primary hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="gradeLevelIds"
                        value={level.id}
                        checked={isChecked}
                        onChange={() => toggle(level.id)}
                        className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                      />
                      <span className="flex-1">{level.label}</span>
                      {isChecked && (
                        <span
                          className="flex shrink-0 items-center gap-1.5"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <span className="text-xs text-secondary">RM</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            name={`fee_${level.id}`}
                            defaultValue="0"
                            onKeyDown={blockNonDecimalKey}
                            onInput={sanitizeDecimalInput}
                            aria-label={`Fee per term for ${level.label}`}
                            className={cn(controlClasses, "h-9 w-20 px-2")}
                          />
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </ActionForm>
  );
}
