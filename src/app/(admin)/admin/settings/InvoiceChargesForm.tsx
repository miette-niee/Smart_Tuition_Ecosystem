"use client";

import { Fragment, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { updateInvoiceCharges } from "@/services/actions/admin";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ChargeAmountInput } from "@/components/feature/ChargeAmountInput";
import { parseChargeAmountText, type InvoiceChargeConfig } from "@/lib/invoice-charges";

let nextRowId = 0;
function newRowId() {
  nextRowId += 1;
  return `new-${Date.now()}-${nextRowId}`;
}

interface ChargeRow {
  id: string;
  label: string;
  mode: InvoiceChargeConfig["mode"] | null;
  amountText: string;
  enabled: boolean;
}

function toConfig(row: ChargeRow): InvoiceChargeConfig {
  const { value, direction } = parseChargeAmountText(row.amountText);
  return {
    id: row.id,
    label: row.label,
    mode: row.mode ?? "fixed",
    direction,
    value,
    enabled: row.enabled,
  };
}

const SAMPLE_LINES = [
  { description: "Sample Subject #1", qty: 1, unit: 100 },
  { description: "Sample Subject #2", qty: 1, unit: 120 },
  { description: "Sample Subject #3", qty: 1, unit: 150 },
];
const SAMPLE_SUBTOTAL = SAMPLE_LINES.reduce((sum, line) => sum + line.unit * line.qty, 0);

function formatDateLong(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function plainAmount(value: number): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function InvoiceChargesForm({
  enabled: initialEnabled,
  charges: initialCharges,
  centerName,
  paymentTerms,
  footerNote,
}: {
  enabled: boolean;
  charges: InvoiceChargeConfig[];
  centerName: string;
  paymentTerms: string;
  footerNote: string;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [charges, setCharges] = useState<ChargeRow[]>(
    initialCharges.map((charge) => ({
      id: charge.id,
      label: charge.label,
      mode: charge.mode,
      amountText: charge.direction === "deduct" ? `(${charge.value})` : String(charge.value),
      enabled: charge.enabled,
    })),
  );

  function addCharge() {
    setCharges((rows) => [
      ...rows,
      { id: newRowId(), label: "", mode: "fixed", amountText: "", enabled: true },
    ]);
  }

  function updateCharge(id: string, patch: Partial<ChargeRow>) {
    setCharges((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function removeCharge(id: string) {
    setCharges((rows) => rows.filter((row) => row.id !== id));
  }

  const resolved = charges
    .filter((row) => row.label.trim() && parseChargeAmountText(row.amountText).value > 0)
    .map((row) => {
      const config = toConfig(row);
      const magnitude = config.mode === "percent" ? (SAMPLE_SUBTOTAL * config.value) / 100 : config.value;
      return { label: config.label, amount: config.direction === "deduct" ? -magnitude : magnitude };
    });
  const previewTotal = Math.max(0, SAMPLE_SUBTOTAL + resolved.reduce((sum, c) => sum + c.amount, 0));

  const today = new Date();
  const dueDate = new Date(today);
  dueDate.setDate(dueDate.getDate() + 15);
  const billingPeriodLabel = today.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-4">
      {enabled && (
        <Card>
          <CardHeader
            title="Preview"
            description="How this shows on the invoice PDF a family downloads."
          />
          <CardBody>
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-field p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="text-lg font-bold text-primary">{centerName}</span>
                <div className="text-right">
                  <p className="text-lg font-bold text-primary">INVOICE</p>
                  <p className="text-xs text-secondary"># SAMPLE-0000</p>
                </div>
              </div>

              <div className="border-t border-border" />

              <div className="flex items-start justify-between gap-6 text-sm">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-secondary">BILLED TO</p>
                  <p className="mt-1.5 font-bold text-primary">Sample Student</p>
                  <p className="text-secondary">Form 5</p>
                </div>
                <div className="shrink-0">
                  <p className="text-xs font-semibold tracking-wide text-secondary">INVOICE DETAILS</p>
                  <div className="mt-1.5 grid grid-cols-[auto_auto_1fr] items-baseline gap-x-2 gap-y-1">
                    {[
                      ["Billing Period", billingPeriodLabel],
                      ["Issued On", formatDateLong(today)],
                      ["Due On", formatDateLong(dueDate)],
                      ["Status", "Unpaid"],
                    ].map(([label, value]) => (
                      <Fragment key={label}>
                        <span className="whitespace-nowrap text-secondary">{label}</span>
                        <span className="text-secondary">:</span>
                        <span className="text-right font-medium whitespace-nowrap text-primary">{value}</span>
                      </Fragment>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="grid grid-cols-[1fr_50px_90px_100px] gap-2 bg-surface px-3 py-2 text-xs font-semibold text-secondary">
                  <span>Description</span>
                  <span>Qty</span>
                  <span className="text-right">Unit (RM)</span>
                  <span className="text-right">Amount (RM)</span>
                </div>
                {SAMPLE_LINES.map((line) => (
                  <div
                    key={line.description}
                    className="grid grid-cols-[1fr_50px_90px_100px] gap-2 px-3 py-2 text-sm text-primary"
                  >
                    <span>{line.description}</span>
                    <span>{line.qty}</span>
                    <span className="text-right tabular-nums">{plainAmount(line.unit)}</span>
                    <span className="text-right tabular-nums">{plainAmount(line.unit * line.qty)}</span>
                  </div>
                ))}
                <div className="border-t border-border" />
              </div>

              <div className="ml-auto flex w-full max-w-xs flex-col gap-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-secondary">Subtotal</span>
                  <span className="tabular-nums text-primary">{plainAmount(SAMPLE_SUBTOTAL)}</span>
                </div>
                {resolved.map((c) => (
                  <div key={c.label} className="flex items-center justify-between">
                    <span className="text-secondary">{c.label}</span>
                    <span className="tabular-nums text-primary">
                      {c.amount < 0 && "-"}
                      {plainAmount(Math.abs(c.amount))}
                    </span>
                  </div>
                ))}
                <div className="mt-1 flex items-center justify-between border-t border-border pt-1.5 text-base font-bold">
                  <span className="text-primary">Total</span>
                  <span className="tabular-nums text-primary">{formatMoney(previewTotal)}</span>
                </div>
              </div>

              <div className="flex flex-col gap-1 border-t border-border pt-3 text-xs text-secondary">
                <p>
                  <span className="font-semibold">Payment Terms: </span>
                  {paymentTerms}
                </p>
                <p>{footerNote}</p>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      <ActionForm
        action={updateInvoiceCharges}
        submitLabel="Save"
        submitVariant="success"
        submitIcon={Check}
        errorTitle="Could not save invoice charges"
        requireDirty
        footer={
          enabled && (
            <Button type="button" variant="secondary" icon={Plus} onClick={addCharge}>
              Add Charge
            </Button>
          )
        }
      >
        {() => (
          <div className="flex flex-col gap-4">
            <label className="flex items-start gap-2 rounded-md border border-border px-3 py-2.5">
              <input
                type="checkbox"
                name="charges_enabled"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-action)]"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-primary">Display Charges/Discount</span>
                <span className="text-xs text-secondary">
                  Off by default — no extra rows show on the invoice until this is on and at
                  least one charge below is configured and enabled.
                </span>
              </span>
            </label>

            {enabled && (
              <div className="flex flex-col gap-3">
                {charges.map((charge) => {
                  const isDraft = !charge.label.trim() && charge.amountText.trim() === "";
                  return (
                    <div
                      key={charge.id}
                      className={cn(
                        "flex flex-col gap-4 rounded-lg border p-3",
                        isDraft ? "border-dashed border-border bg-surface" : "border-border",
                      )}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor={`charge-name-${charge.id}`} className="text-sm font-medium text-primary">
                            Name
                          </label>
                          <button
                            type="button"
                            onClick={() => removeCharge(charge.id)}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-secondary hover:text-error"
                            aria-label={`Remove ${charge.label || "charge"}`}
                          >
                            <X className="h-4 w-4" aria-hidden />
                          </button>
                        </div>
                        <input
                          id={`charge-name-${charge.id}`}
                          value={charge.label}
                          onChange={(event) => updateCharge(charge.id, { label: event.target.value })}
                          className="h-11 w-full rounded-lg border border-border bg-field px-3 text-sm text-primary"
                        />
                      </div>

                      <div className="flex flex-wrap items-start gap-4">
                        <ChargeAmountInput
                          mode={charge.mode ?? "fixed"}
                          onModeChange={(mode) => updateCharge(charge.id, { mode })}
                          value={charge.amountText}
                          onChange={(event) => updateCharge(charge.id, { amountText: event.target.value })}
                          className="w-56"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <input type="hidden" name="charges" value={JSON.stringify(charges.map(toConfig))} />
          </div>
        )}
      </ActionForm>
    </div>
  );
}
