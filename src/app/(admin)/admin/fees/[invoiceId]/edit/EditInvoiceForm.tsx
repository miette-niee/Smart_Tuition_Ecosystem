"use client";

import { Fragment, useState } from "react";
import { Plus, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { LineItemEditor } from "./LineItemEditor";
import { updateInvoiceFull } from "@/services/actions/billing";
import { formatMoney, monthLabel, humanise } from "@/lib/format";
import { ChargeAmountInput } from "@/components/feature/ChargeAmountInput";
import { parseChargeAmountText, type InvoiceChargeConfig } from "@/lib/invoice-charges";
import { toDateKey } from "@/lib/dateTime";

const STATUS_OPTIONS = [
  { value: "UNPAID", label: "Unpaid" },
  { value: "PARTIAL", label: "Partly paid" },
  { value: "PAID", label: "Paid" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "CANCELLED", label: "Cancelled" },
];

interface ChargeRow {
  id: string;
  label: string;
  mode: InvoiceChargeConfig["mode"] | null;
  amountText: string;
  enabled: boolean;
}

let nextRowId = 0;
function newRowId() {
  nextRowId += 1;
  return `charge-${Date.now()}-${nextRowId}`;
}

function toChargeConfig(row: ChargeRow): InvoiceChargeConfig {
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

function chargeRowFromSnapshot(charge: { label: string; amount: number }): ChargeRow {
  return {
    id: newRowId(),
    label: charge.label,
    mode: "fixed",
    amountText: charge.amount < 0 ? `(${Math.abs(charge.amount)})` : String(charge.amount),
    enabled: true,
  };
}

function plainAmount(value: number): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDateLong(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export interface EditableInvoice {
  id: string;
  invoiceNumber: string;
  period: string;
  issuedOn: Date;
  dueDate: Date;
  status: string;
  studentName: string;
  studentLevelLabel: string;
  subtotal: number;
  taxRate: number;
  lines: { id: string; description: string; quantity: number; lineTotal: number }[];
  chargesSnapshot: { label: string; amount: number }[];
}

export function EditInvoiceForm({
  invoice,
  centerName,
  paymentTerms,
  footerNote,
}: {
  invoice: EditableInvoice;
  centerName: string;
  paymentTerms: string;
  footerNote: string;
}) {
  const [status, setStatus] = useState(invoice.status);
  const [dueDate, setDueDate] = useState(toDateKey(invoice.dueDate));
  const [note, setNote] = useState("");
  const [charges, setCharges] = useState<ChargeRow[]>(() =>
    invoice.chargesSnapshot.map(chargeRowFromSnapshot),
  );
  const [linesRevision, setLinesRevision] = useState(0);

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
      const config = toChargeConfig(row);
      const magnitude = config.mode === "percent" ? (invoice.subtotal * config.value) / 100 : config.value;
      return { label: config.label, amount: config.direction === "deduct" ? -magnitude : magnitude };
    });
  const taxAmount = (invoice.subtotal * invoice.taxRate) / 100;
  const total = Math.max(
    0,
    invoice.subtotal + taxAmount + resolved.reduce((sum, c) => sum + c.amount, 0),
  );

  const invoiceStep: FormStep = {
    id: "invoice",
    title: "Invoice",
    description: "Who this is for, and its current status.",
    fields: ["status"],
    requiredFields: { status: "a status" },
    render: () => (
      <>
        <input type="hidden" name="id" value={invoice.id} />
        <div className="rounded-lg border border-border p-3">
          <p className="text-sm font-medium text-primary">{invoice.studentName}</p>
          <p className="text-xs text-secondary">
            {invoice.studentLevelLabel} · {invoice.invoiceNumber} · {monthLabel(invoice.period)}
          </p>
        </div>
        <Select
          label="Status"
          name="status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          options={STATUS_OPTIONS}
          required
        />
      </>
    ),
  };

  const previewStep: FormStep = {
    id: "preview",
    title: "Preview",
    description: "Exactly what this student sees on the invoice PDF.",
    fields: [],
    render: () => (
      <>
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-field p-6">
          <div className="flex items-start justify-between gap-3">
            <span className="text-lg font-bold text-primary">{centerName}</span>
            <div className="text-right">
              <p className="text-lg font-bold text-primary">INVOICE</p>
              <p className="text-xs text-secondary">{invoice.invoiceNumber}</p>
            </div>
          </div>

          <div className="border-t border-border" />

          <div className="flex flex-wrap items-start justify-between gap-6 text-sm">
            <div>
              <p className="text-xs font-semibold tracking-wide text-secondary">BILLED TO</p>
              <p className="mt-1.5 font-bold text-primary">{invoice.studentName}</p>
              <p className="text-secondary">{invoice.studentLevelLabel}</p>
            </div>
            <div className="shrink-0">
              <p className="text-xs font-semibold tracking-wide text-secondary">INVOICE DETAILS</p>
              <div className="mt-1.5 grid grid-cols-[auto_auto_1fr] items-baseline gap-x-2 gap-y-1">
                {[
                  ["Billing Period", monthLabel(invoice.period)],
                  ["Issued On", formatDateLong(invoice.issuedOn)],
                  ["Due On", formatDateLong(new Date(`${dueDate}T00:00:00Z`))],
                  ["Status", humanise(status)],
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
            <div className="grid grid-cols-[1fr_50px_100px] gap-2 bg-surface px-3 py-2 text-xs font-semibold text-secondary">
              <span>Description</span>
              <span>Qty</span>
              <span className="text-right">Amount (RM)</span>
            </div>
            {invoice.lines.map((line) => (
              <div
                key={line.id}
                className="grid grid-cols-[1fr_50px_100px] gap-2 px-3 py-2 text-sm text-primary"
              >
                <span>{line.description}</span>
                <span>{line.quantity}</span>
                <span className="text-right tabular-nums">{plainAmount(line.lineTotal)}</span>
              </div>
            ))}
            <div className="border-t border-border" />
          </div>

          <div className="ml-auto flex w-full max-w-xs flex-col gap-1.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-secondary">Subtotal</span>
              <span className="tabular-nums text-primary">{plainAmount(invoice.subtotal)}</span>
            </div>
            {invoice.taxRate > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-secondary">Service Tax ({invoice.taxRate}%)</span>
                <span className="tabular-nums text-primary">{plainAmount(taxAmount)}</span>
              </div>
            )}
            {resolved.map((c, i) => (
              <div key={`${c.label}-${i}`} className="flex items-center justify-between">
                <span className="text-secondary">{c.label}</span>
                <span className="tabular-nums text-primary">
                  {c.amount < 0 && "-"}
                  {plainAmount(Math.abs(c.amount))}
                </span>
              </div>
            ))}
            <div className="mt-1 flex items-center justify-between border-t border-border pt-1.5 text-base font-bold">
              <span className="text-primary">Total</span>
              <span className="tabular-nums text-primary">{formatMoney(total)}</span>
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

        <LineItemEditor
          invoiceId={invoice.id}
          lines={invoice.lines}
          onSaved={() => setLinesRevision((n) => n + 1)}
        />
        <input type="hidden" name="linesRevision" value={linesRevision} />

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-primary">Charges for this invoice only</p>
            <Button type="button" variant="secondary" icon={Plus} onClick={addCharge}>
              {charges.length > 0 ? "Add More Charge" : "Add Charge"}
            </Button>
          </div>

          {charges.map((charge) => (
            <div key={charge.id} className="flex flex-col gap-4 rounded-lg border border-border p-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`edit-invoice-charge-name-${charge.id}`} className="text-sm font-medium text-primary">
                  Name
                </label>
                <input
                  id={`edit-invoice-charge-name-${charge.id}`}
                  placeholder="e.g. Late Enrolment Fee"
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

                <div className="ml-auto flex flex-col gap-1.5">
                  <span className="invisible text-sm font-medium">Cancel</span>
                  <Button
                    type="button"
                    variant="ghostDanger"
                    onClick={() => removeCharge(charge.id)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <input type="hidden" name="charges" value={JSON.stringify(charges.map(toChargeConfig))} />
      </>
    ),
  };

  const dueDateStep: FormStep = {
    id: "duedate",
    title: "Due Date and Note",
    description: `Updating the invoice for ${invoice.studentName}.`,
    fields: ["dueDate", "note"],
    requiredFields: { dueDate: "a due date" },
    render: ({ fieldErrors }) => (
      <>
        <DatePicker
          label="Due Date"
          name="dueDate"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          required
          error={fieldErrors?.dueDate}
        />
        <Textarea
          label="Note"
          name="note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          hint="The family sees this on their fee screen."
        />
      </>
    ),
  };

  return (
    <StepForm
      action={updateInvoiceFull}
      steps={[invoiceStep, previewStep, dueDateStep]}
      submitLabel="Update Invoice"
      submitIcon={Check}
      submitVariant="success"
      title="Could not update the invoice"
      requireDirty
    />
  );
}
