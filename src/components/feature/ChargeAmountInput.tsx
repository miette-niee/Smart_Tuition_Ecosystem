"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";
import { Field, controlClasses, controlErrorClasses } from "@/components/ui/Field";
import { SegmentedToggle, type SegmentedOption } from "@/components/ui/SegmentedToggle";
import type { InvoiceChargeConfig } from "@/lib/invoice-charges";

type ChargeMode = InvoiceChargeConfig["mode"];

const MODE_OPTIONS: SegmentedOption<ChargeMode>[] = [
  { value: "percent", label: "%" },
  { value: "fixed", label: "RM" },
];

const NOT_AMOUNT_TEXT = /[^0-9.()-]/g;

export function ChargeAmountInput({
  mode,
  onModeChange,
  value,
  onChange,
  error,
  className,
}: {
  mode: ChargeMode;
  onModeChange: (mode: ChargeMode) => void;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  className?: string;
}) {
  const inputId = useId();

  return (
    <Field
      label="Amount"
      htmlFor={inputId}
      error={error}
      hint="Wrap it in ( ) to deduct — otherwise it adds to the total."
    >
      <div
        className={cn(
          controlClasses,
          "flex items-stretch gap-1 p-1 focus-within:border-secondary",
          error && controlErrorClasses,
          className,
        )}
      >
        <SegmentedToggle
          size="compact"
          ariaLabel="Amount type"
          value={mode}
          options={MODE_OPTIONS}
          onChange={onModeChange}
          className="h-auto rounded-md border-0"
        />
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(event) => {
            event.currentTarget.value = event.currentTarget.value.replace(NOT_AMOUNT_TEXT, "");
            onChange(event);
          }}
          aria-invalid={error ? true : undefined}
          className="min-w-0 flex-1 bg-transparent px-2 text-sm text-primary outline-none"
        />
      </div>
    </Field>
  );
}
