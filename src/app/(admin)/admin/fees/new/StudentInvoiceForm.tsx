"use client";

import { Fragment, startTransition, useMemo, useState } from "react";
import { Search, Plus, X, Users, CalendarRange, Check, ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Textarea, Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { Switch } from "@/components/ui/Switch";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { generateInvoicesForStudents } from "@/services/actions/billing";
import { addGlobalCharge } from "@/services/actions/admin";
import { formatMoney, monthLabel } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  STEP_CARD_BODY_CLASSES,
  STEP_CARD_CLASSES,
  STEP_LAYOUT_CLASSES,
  STEP_NAV_CLASSES,
  STEP_PANEL_CLASSES,
} from "@/components/feature/StepRail";
import { ChargeAmountInput } from "@/components/feature/ChargeAmountInput";
import { parseChargeAmountText, type InvoiceChargeConfig } from "@/lib/invoice-charges";
import { useActionResult } from "@/lib/useActionResult";

export interface BillableStudent {
  id: string;
  name: string;
  levelCode: string;
  levelLabel: string;
  billedPeriods: string[];
  lines: { description: string; quantity: number; unitAmount: number; lineTotal: number }[];
  subtotal: number;
  siblingCount: number;
  hasSchedule: boolean;
}

let nextRowId = 0;
function newRowId() {
  nextRowId += 1;
  return `charge-${Date.now()}-${nextRowId}`;
}

function resolveLocal(subtotal: number, configs: InvoiceChargeConfig[]) {
  return configs
    .filter((c) => c.enabled)
    .map((c) => {
      const magnitude = c.mode === "percent" ? (subtotal * c.value) / 100 : c.value;
      return { label: c.label, amount: c.direction === "deduct" ? -magnitude : magnitude };
    });
}

function formatDateLong(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function plainAmount(value: number): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const STEP_LABELS = ["Choose a Student", "Preview", "Due Date and Note"];

function StepRail({
  current,
  maxReachable,
  onSelect,
}: {
  current: number;
  maxReachable: number;
  onSelect: (step: number) => void;
}) {
  return (
    <nav aria-label="Form steps" className={STEP_NAV_CLASSES}>
      <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
        {STEP_LABELS.map((label, index) => {
          const step = index + 1;
          const done = step < current;
          const active = step === current;
          const reachable = step <= maxReachable;
          return (
            <li key={label} className="min-w-0 flex-1 lg:flex-none">
              <button
                type="button"
                disabled={!reachable}
                onClick={() => onSelect(step)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex w-full min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-left",
                  active ? "border-secondary bg-surface" : "border-transparent",
                  reachable
                    ? "hover:bg-surface"
                    : "cursor-not-allowed opacity-60",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                    done
                      ? "border-success bg-success text-on-fill"
                      : active
                        ? "border-secondary text-primary"
                        : "border-border text-secondary",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : step}
                </span>
                <span
                  className={cn(
                    "block truncate text-sm",
                    active ? "font-medium text-primary" : "text-secondary",
                  )}
                >
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function LocalLineEditor({
  rows,
  onSave,
  onRemove,
}: {
  rows: { index: number; description: string; amount: number }[];
  onSave: (index: number, description: string, amount: number) => void;
  onRemove: (index: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [amountText, setAmountText] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selected = rows.find((row) => row.index === selectedIndex) ?? null;

  function select(index: number | null) {
    setSelectedIndex(index);
    const row = index === null ? null : rows.find((r) => r.index === index);
    setDescription(row?.description ?? "");
    setAmountText(row ? row.amount.toFixed(2) : "");
  }

  const dirty = Boolean(
    selected && (description !== selected.description || amountText !== selected.amount.toFixed(2)),
  );
  const amount = Number(amountText.replace(/[^0-9.]/g, ""));
  const validAmount = Number.isFinite(amount) && amount >= 0;

  function save() {
    if (!selected || !description.trim() || !validAmount) return;
    onSave(selected.index, description.trim(), amount);
    select(null);
  }

  function remove() {
    if (!selected) return;
    onRemove(selected.index);
    setConfirmOpen(false);
    select(null);
  }

  function cancel() {
    setExpanded(false);
    select(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-primary">Edit or Remove a Billed Item</p>
        <Button
          type="button"
          variant="secondary"
          icon={Pencil}
          onClick={() => setExpanded((current) => !current)}
        >
          Modify
        </Button>
      </div>

      {expanded && (
        <div className="flex flex-col gap-4 rounded-lg border border-border p-3">
          <Select
            label="Line Item"
            placeholder={rows.length === 0 ? "No line items to edit" : "Choose a line item"}
            options={rows.map((row) => ({
              value: String(row.index),
              label: `${row.description} — ${formatMoney(row.amount)}`,
            }))}
            value={selectedIndex === null ? "" : String(selectedIndex)}
            onChange={(event) => select(event.target.value === "" ? null : Number(event.target.value))}
            disabled={rows.length === 0}
          />

          {selected && (
            <>
              <Input
                label="Item Name"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
              />
              <Input
                label="Price (RM)"
                type="text"
                inputMode="decimal"
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
                required
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button type="button" variant="destructive" icon={Trash2} onClick={() => setConfirmOpen(true)}>
                  Delete
                </Button>
                <Button type="button" variant="ghostDanger" onClick={cancel}>
                  Cancel
                </Button>
                <Button type="button" variant="success" icon={Check} disabled={!dirty || !description.trim() || !validAmount} onClick={save}>
                  Save Changes
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Are You Sure?"
        description={selected ? `Remove "${selected.description}" from this invoice? This can't be undone.` : ""}
        footer={
          <>
            <Button type="button" variant="ghostDanger" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={remove}>
              Confirm
            </Button>
          </>
        }
      />
    </div>
  );
}

interface ChargeRow {
  id: string;
  label: string;
  mode: InvoiceChargeConfig["mode"] | null;
  amountText: string;
  enabled: boolean;
}

interface LineOverride {
  description: string;
  amount: number;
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

export function StudentInvoiceForm({
  students,
  levels,
  period,
  defaultDueDate,
  globalCharges,
  siblingDiscountPercent,
  serviceTaxRatePercent,
  centerName,
  paymentTerms,
  footerNote,
}: {
  students: BillableStudent[];
  levels: { value: string; label: string }[];
  period: string;
  defaultDueDate: string;
  globalCharges: InvoiceChargeConfig[];
  siblingDiscountPercent: number;
  serviceTaxRatePercent: number;
  centerName: string;
  paymentTerms: string;
  footerNote: string;
}) {
  const [level, setLevel] = useState("");
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [step, setStep] = useState(1);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [perInvoiceCharges, setPerInvoiceCharges] = useState<ChargeRow[]>([]);
  const [lineEdits, setLineEdits] = useState<Record<string, Record<number, LineOverride>>>({});
  const [removedLines, setRemovedLines] = useState<Record<string, Set<number>>>({});
  const [dismissedSiblingIds, setDismissedSiblingIds] = useState<Set<string>>(new Set());
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [note, setNote] = useState("");
  const [recurring, setRecurring] = useState(true);
  const toast = useToast();

  const shown = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return students.filter((s) => {
      if (level && s.levelCode !== level) return false;
      if (needle && !s.name.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [students, level, term]);

  const selectedList = useMemo(
    () => students.filter((s) => selected.has(s.id)),
    [students, selected],
  );
  const current = selectedList[previewIndex] ?? null;
  const alreadyBilled = current?.billedPeriods.includes(period) ?? false;

  function toggleSelected(id: string) {
    setSelected((rows) => {
      const next = new Set(rows);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const billingRows = current
    ? current.lines
        .map((line, index) => ({
          index,
          description: line.description,
          qty: line.quantity,
          unit: line.unitAmount,
          amount: line.lineTotal,
        }))
        .filter((row) => !removedLines[current.id]?.has(row.index))
        .map((row) => {
          const edit = lineEdits[current.id]?.[row.index];
          if (!edit) return row;
          return {
            ...row,
            description: edit.description,
            amount: edit.amount,
            unit: row.qty ? edit.amount / row.qty : edit.amount,
          };
        })
    : [];
  const effectiveSubtotal = billingRows.reduce((sum, row) => sum + row.amount, 0);

  const taxResolved = (subtotal: number) =>
    serviceTaxRatePercent > 0
      ? [{ label: `Service Tax (${serviceTaxRatePercent}%)`, amount: (subtotal * serviceTaxRatePercent) / 100 }]
      : [];
  const globalResolved = current
    ? [...taxResolved(effectiveSubtotal), ...resolveLocal(effectiveSubtotal, globalCharges)]
    : [];
  const perInvoiceResolved = useMemo(
    () =>
      perInvoiceCharges
        .filter((row) => row.label.trim() && parseChargeAmountText(row.amountText).value > 0)
        .map(toChargeConfig),
    [perInvoiceCharges],
  );
  const appliedResolved = current ? resolveLocal(effectiveSubtotal, perInvoiceResolved) : [];
  const total = current
    ? Math.max(
        0,
        effectiveSubtotal + [...globalResolved, ...appliedResolved].reduce((sum, c) => sum + c.amount, 0),
      )
    : 0;

  const showSiblingSuggestion =
    current &&
    current.siblingCount > 0 &&
    !dismissedSiblingIds.has(current.id) &&
    !globalCharges.some((c) => c.label.toLowerCase().includes("sibling")) &&
    !perInvoiceCharges.some((c) => c.label.toLowerCase().includes("sibling"));

  const [genState, genAction, genPending] = useActionResult(generateInvoicesForStudents, {
    toastSuccess: false,
    onSuccess: (result) => {
      toast(result.message ?? "Invoices raised.", "success");
      setSelected(new Set());
      setPerInvoiceCharges([]);
      setLineEdits({});
      setRemovedLines({});
      setNote("");
      setDueDate(defaultDueDate);
      setRecurring(true);
      setStep(1);
      setPreviewIndex(0);
    },
  });

  const [, globalAction, globalPending] = useActionResult(addGlobalCharge, {
    toastSuccess: false,
    onSuccess: (result) => {
      toast(result.message ?? "Added to every invoice.", "success");
      if (current) setDismissedSiblingIds((rows) => new Set(rows).add(current.id));
    },
  });

  function applySiblingToThisInvoiceOnly() {
    if (!current) return;
    setPerInvoiceCharges((rows) => [
      ...rows,
      {
        id: newRowId(),
        label: "Sibling Discount",
        mode: "percent",
        amountText: `(${siblingDiscountPercent})`,
        enabled: true,
      },
    ]);
    setDismissedSiblingIds((rows) => new Set(rows).add(current.id));
  }

  function applySiblingToAllInvoices() {
    const fd = new FormData();
    fd.set("label", "Sibling Discount");
    fd.set("mode", "percent");
    fd.set("value", String(siblingDiscountPercent));
    fd.set("direction", "deduct");
    globalAction(fd);
  }

  function addCharge() {
    setPerInvoiceCharges((rows) => [
      ...rows,
      { id: newRowId(), label: "", mode: "fixed", amountText: "", enabled: true },
    ]);
  }
  function updateCharge(id: string, patch: Partial<ChargeRow>) {
    setPerInvoiceCharges((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }
  function removeCharge(id: string) {
    setPerInvoiceCharges((rows) => rows.filter((row) => row.id !== id));
  }

  function submitFinal() {
    const fd = new FormData();
    for (const s of selectedList) fd.append("studentIds", s.id);
    fd.set("scope", recurring ? "year" : "once");
    fd.set("charges", JSON.stringify(perInvoiceCharges.map(toChargeConfig)));
    fd.set("dueDate", dueDate);
    fd.set("note", note);
    fd.set("lineOverrides", JSON.stringify(buildLineOverridesPayload()));
    startTransition(() => genAction(fd));
  }

  function buildLineOverridesPayload() {
    const payload: Record<
      string,
      { edits?: Record<number, LineOverride>; removed?: number[] }
    > = {};
    for (const student of selectedList) {
      const edits = lineEdits[student.id];
      const removed = removedLines[student.id];
      const hasEdits = edits && Object.keys(edits).length > 0;
      const hasRemoved = removed && removed.size > 0;
      if (!hasEdits && !hasRemoved) continue;
      payload[student.id] = {
        ...(hasEdits ? { edits } : {}),
        ...(hasRemoved ? { removed: [...removed] } : {}),
      };
    }
    return payload;
  }
  const today = new Date();
  const previewDueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? new Date(`${dueDate}T00:00:00`) : today;

  return (
    <div className={STEP_LAYOUT_CLASSES}>
      <StepRail
        current={step}
        maxReachable={selected.size > 0 ? 3 : 1}
        onSelect={(target) => {
          if (target === 2) setPreviewIndex(0);
          setStep(target);
        }}
      />

      <div className={STEP_PANEL_CLASSES}>
      {step === 1 && (
        <Card className={STEP_CARD_CLASSES}>
          <CardHeader
            title="Choose a Student"
            description={`Billing for ${monthLabel(period)} — always the month ahead, so a schedule set up mid-month starts fresh.`}
          />
          <CardBody className={cn("flex flex-col gap-4", STEP_CARD_BODY_CLASSES)}>
            <div className="flex flex-wrap items-end gap-3 pt-2 pb-2">
              <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-80">
                <span className="invisible text-sm font-medium">Search</span>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
                    aria-hidden
                  />
                  <input
                    value={term}
                    onChange={(event) => setTerm(event.target.value)}
                    placeholder="Search"
                    aria-label="Search students"
                    className="h-11 w-full min-w-0 rounded-lg border border-border bg-field pr-3 pl-9 text-sm text-primary placeholder:text-secondary"
                  />
                </div>
              </div>
              <div className="w-48">
                <Select
                  label="Standard"
                  value={level}
                  onChange={(event) => setLevel(event.target.value)}
                  placeholder="All"
                  options={levels}
                />
              </div>
            </div>

            {shown.length === 0 ? (
              <EmptyState title="Nobody Here" description="No student matches that search." />
            ) : (
              <ul className="grid content-start gap-2 sm:grid-cols-2">
                {shown.map((student) => {
                  const checked = selected.has(student.id);
                  return (
                    <li key={student.id}>
                      <label
                        className={cn(
                          "flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm",
                          checked
                            ? "border-secondary bg-surface text-primary"
                            : "border-border text-primary hover:bg-surface",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelected(student.id)}
                          aria-label={`Select ${student.name}`}
                          className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {student.name}
                          <span className="block text-xs text-secondary">
                            {student.lines.length === 0
                              ? "Nothing to bill"
                              : `${student.lines.length} subject${student.lines.length === 1 ? "" : "s"} · ${formatMoney(student.subtotal)}`}
                          </span>
                        </span>
                        {student.hasSchedule && (
                          <Badge tone="neutral">
                            <CalendarRange className="mr-1 inline h-3 w-3" aria-hidden />
                            Recurring
                          </Badge>
                        )}
                        {student.siblingCount > 0 && (
                          <Badge tone="neutral">
                            <Users className="mr-1 inline h-3 w-3" aria-hidden />
                            {student.siblingCount}
                          </Badge>
                        )}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                disabled={selected.size === 0}
                onClick={() => {
                  setPreviewIndex(0);
                  setStep(2);
                }}
              >
                Continue{selected.size > 0 ? ` (${selected.size})` : ""}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {step === 2 && current && (
        <Card className={STEP_CARD_CLASSES}>
          <CardHeader
            title="Preview"
            description="Exactly what this student would see on the invoice PDF."
            action={
              selectedList.length > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewIndex((i) => Math.max(0, i - 1))}
                    disabled={previewIndex === 0}
                    aria-label="Previous student"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-secondary hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                  </button>
                  <span className="text-sm whitespace-nowrap text-secondary">
                    {previewIndex + 1} of {selectedList.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewIndex((i) => Math.min(selectedList.length - 1, i + 1))}
                    disabled={previewIndex === selectedList.length - 1}
                    aria-label="Next student"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-secondary hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              )
            }
          />
          <CardBody className={cn("flex flex-col gap-4", STEP_CARD_BODY_CLASSES)}>
            {current.hasSchedule && (
              <ErrorState
                title="Already on a Recurring Schedule"
                description="This student is already billed automatically every month. Cancel that schedule on Fee Management before raising another invoice here."
              />
            )}
            {alreadyBilled && (
              <ErrorState
                title="Already Invoiced"
                description={`${current.name} already has an invoice for ${monthLabel(period)}.`}
              />
            )}

            <div className="flex flex-col gap-4 rounded-lg border border-border bg-field p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="text-lg font-bold text-primary">{centerName}</span>
                <div className="text-right">
                  <p className="text-lg font-bold text-primary">INVOICE</p>
                  <p className="text-xs text-secondary">Not yet issued</p>
                </div>
              </div>

              <div className="border-t border-border" />

              <div className="flex flex-wrap items-start justify-between gap-6 text-sm">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-secondary">BILLED TO</p>
                  <p className="mt-1.5 font-bold text-primary">{current.name}</p>
                  <p className="text-secondary">{current.levelLabel}</p>
                </div>
                <div className="shrink-0">
                  <p className="text-xs font-semibold tracking-wide text-secondary">INVOICE DETAILS</p>
                  <div className="mt-1.5 grid grid-cols-[auto_auto_1fr] items-baseline gap-x-2 gap-y-1">
                    {[
                      ["Billing Period", monthLabel(period)],
                      ["Issued On", formatDateLong(today)],
                      ["Due On", formatDateLong(previewDueDate)],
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

              {billingRows.length === 0 ? (
                <EmptyState title="Nothing to Bill" description="No active enrolment and no transport booked." />
              ) : (
                <div>
                  <div className="grid grid-cols-[1fr_50px_90px_100px] gap-2 bg-surface px-3 py-2 text-xs font-semibold text-secondary">
                    <span>Description</span>
                    <span>Qty</span>
                    <span className="text-right">Unit (RM)</span>
                    <span className="text-right">Amount (RM)</span>
                  </div>
                  {billingRows.map((line) => (
                    <div
                      key={line.index}
                      className="grid grid-cols-[1fr_50px_90px_100px] gap-2 px-3 py-2 text-sm text-primary"
                    >
                      <span>{line.description}</span>
                      <span>{line.qty}</span>
                      <span className="text-right tabular-nums">{plainAmount(line.unit)}</span>
                      <span className="text-right tabular-nums">{plainAmount(line.amount)}</span>
                    </div>
                  ))}
                  <div className="border-t border-border" />
                </div>
              )}

              <div className="ml-auto flex w-full max-w-xs flex-col gap-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-secondary">Subtotal</span>
                  <span className="tabular-nums text-primary">{plainAmount(effectiveSubtotal)}</span>
                </div>
                {[...globalResolved, ...appliedResolved].map((c, i) => (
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

            {billingRows.length > 0 && (
              <LocalLineEditor
                key={current.id}
                rows={billingRows}
                onSave={(index, description, amount) =>
                  setLineEdits((all) => ({
                    ...all,
                    [current.id]: { ...all[current.id], [index]: { description, amount } },
                  }))
                }
                onRemove={(index) =>
                  setRemovedLines((all) => {
                    const next = new Set(all[current.id] ?? []);
                    next.add(index);
                    return { ...all, [current.id]: next };
                  })
                }
              />
            )}

            {showSiblingSuggestion && (
              <div className="flex flex-col gap-2 rounded-lg border border-secondary/30 bg-surface p-3 text-sm">
                <p className="text-primary">
                  {current.name} has {current.siblingCount} sibling{current.siblingCount === 1 ? "" : "s"} also
                  enrolled — apply a {siblingDiscountPercent}% sibling discount?
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={globalPending}
                    onClick={applySiblingToAllInvoices}
                  >
                    Apply to All Invoices
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={applySiblingToThisInvoiceOnly}>
                    Apply to This Invoice Only
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => current && setDismissedSiblingIds((rows) => new Set(rows).add(current.id))}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-primary">Charges for this invoice only</p>
                <Button type="button" variant="secondary" icon={Plus} onClick={addCharge}>
                  {perInvoiceCharges.length > 0 ? "Add More Charge" : "Add Charge"}
                </Button>
              </div>

              {perInvoiceCharges.map((charge) => (
                <div key={charge.id} className="flex flex-col gap-4 rounded-lg border border-border p-3">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor={`invoice-charge-name-${charge.id}`} className="text-sm font-medium text-primary">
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
                      id={`invoice-charge-name-${charge.id}`}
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
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" onClick={() => setStep(3)}>
                Continue
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {step === 3 && (
        <Card className={STEP_CARD_CLASSES}>
          <CardHeader
            title="Due Date and Note"
            description={`Raising ${selectedList.length} invoice${selectedList.length === 1 ? "" : "s"} for ${monthLabel(period)}.`}
          />
          <CardBody className={cn("flex flex-col gap-4", STEP_CARD_BODY_CLASSES)}>
            <DatePicker
              label="Due Date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              required
            />
            <Textarea
              label="Note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              hint="The family sees this on their fee screen."
            />

            <label className="flex items-start gap-3 rounded-md border border-border px-3 py-2.5">
              <Switch checked={recurring} onChange={setRecurring} label="Bill Every Month for the Rest of the Year" />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-primary">
                  {recurring ? "Set up for the whole year" : "Generate for next month only"}
                </span>
                <span className="text-xs text-secondary">
                  {recurring
                    ? "Bill Now raises this invoice and books every student in this batch onto a schedule that bills automatically for the rest of the year."
                    : "Bill Now raises just this one invoice — nothing repeats automatically."}
                </span>
              </span>
            </label>

            {genState && !genState.ok && <ErrorState title="Could Not Raise the Invoice" description={genState.error} />}

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="success" icon={Check} loading={genPending} onClick={submitFinal}>
                Bill Now
              </Button>
            </div>
          </CardBody>
        </Card>
      )}
      </div>
    </div>
  );
}
