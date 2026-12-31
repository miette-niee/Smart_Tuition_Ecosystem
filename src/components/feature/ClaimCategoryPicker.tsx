"use client";

import { useState } from "react";
import { Field } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { CLAIM_CATEGORY_OPTIONS } from "@/services/claims";

export function ClaimCategoryPicker({
  defaultValue,
  error,
}: {
  defaultValue?: string[];
  error?: string;
}) {
  const [selected, setSelected] = useState<string[]>(defaultValue ?? []);

  function toggle(value: string) {
    setSelected((current) =>
      current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    );
  }

  return (
    <Field label="Category" error={error} required>
      {selected.map((value) => (
        <input key={value} type="hidden" name="categories" value={value} />
      ))}
      <div className="flex flex-wrap gap-2">
        {CLAIM_CATEGORY_OPTIONS.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => toggle(option.value)}
              aria-pressed={active}
              className={cn(
                "min-h-9 rounded-full border px-3.5 text-sm transition-colors",
                active
                  ? "border-primary bg-primary text-bg"
                  : "border-border bg-bg text-secondary hover:border-secondary/40 hover:text-primary",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </Field>
  );
}
