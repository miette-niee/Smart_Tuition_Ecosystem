"use client";

import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Input } from "@/components/ui/Input";
import { updateInvoiceBillingSettings } from "@/services/actions/admin";
import { blockNonDecimalKey, sanitizeDecimalInput } from "@/lib/decimal-input";

export function InvoiceBillingForm({ values }: { values: Record<string, string> }) {
  return (
    <ActionForm
      action={updateInvoiceBillingSettings}
      submitLabel="Save"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save those settings"
      requireDirty
    >
      {() => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Late Fee (RM/Day)"
            name="late_fee_per_day"
            type="text"
            inputMode="decimal"
            onKeyDown={blockNonDecimalKey}
            onInput={sanitizeDecimalInput}
            defaultValue={values.late_fee_per_day ?? ""}
            hint="Charged for every day an invoice sits unpaid past its due date. Set 0 to charge none."
          />
          <Input
            label="Chronic Late Payer Threshold (Invoices)"
            name="chronic_late_threshold"
            type="number"
            min={0}
            step="1"
            defaultValue={values.chronic_late_threshold ?? ""}
            hint="A student is flagged on Fee Management once this many of their invoices have gone overdue or been paid late."
          />
        </div>
      )}
    </ActionForm>
  );
}
