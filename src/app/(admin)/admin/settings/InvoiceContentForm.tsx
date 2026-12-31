"use client";

import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Textarea } from "@/components/ui/Input";
import { updateInvoiceContentSettings } from "@/services/actions/admin";

export function InvoiceContentForm({
  values,
}: {
  values: Record<string, string>;
}) {
  return (
    <ActionForm
      action={updateInvoiceContentSettings}
      submitLabel="Save"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save invoice content"
      requireDirty
    >
      {() => (
        <div className="flex flex-col gap-4">
          <Textarea
            label="Payment Terms"
            name="invoice_payment_terms"
            defaultValue={values.invoice_payment_terms ?? ""}
            placeholder="Leave blank to use the automatic message built from the Late Fee (RM/day) setting."
            hint="Shown at the bottom of every invoice and receipt. Overrides the automatic late-fee message when filled in."
          />
          <Textarea
            label="Footer Note"
            name="invoice_footer_note"
            defaultValue={values.invoice_footer_note || "This document is computer-generated and does not require a signature."}
            hint="The small print at the very bottom of the document."
          />
        </div>
      )}
    </ActionForm>
  );
}
