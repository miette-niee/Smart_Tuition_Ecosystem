"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { updateInvoiceLineItem, removeInvoiceLineItem } from "@/services/actions/billing";
import { formatMoney } from "@/lib/format";

interface Line {
  id: string;
  description: string;
  quantity: number;
  lineTotal: number;
}

export function LineItemEditor({
  invoiceId,
  lines,
  onSaved,
}: {
  invoiceId: string;
  lines: Line[];
  onSaved?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [description, setDescription] = useState("");
  const [amountText, setAmountText] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, startSaving] = useTransition();
  const [deleting, startDeleting] = useTransition();
  const toast = useToast();

  const selected = lines.find((line) => line.id === selectedId) ?? null;

  function select(id: string) {
    setSelectedId(id);
    const line = lines.find((l) => l.id === id);
    setDescription(line?.description ?? "");
    setAmountText(line ? line.lineTotal.toFixed(2) : "");
  }

  const dirty = Boolean(
    selected &&
      (description !== selected.description || amountText !== selected.lineTotal.toFixed(2)),
  );

  function save() {
    if (!selected) return;
    const formData = new FormData();
    formData.set("invoiceId", invoiceId);
    formData.set("lineId", selected.id);
    formData.set("description", description);
    formData.set("amount", amountText);
    startSaving(async () => {
      const result = await updateInvoiceLineItem(null, formData);
      toast(result.ok ? (result.message ?? "Saved.") : result.error, result.ok ? "success" : "error");
      if (result.ok) onSaved?.();
    });
  }

  function remove() {
    if (!selected) return;
    const formData = new FormData();
    formData.set("invoiceId", invoiceId);
    formData.set("lineId", selected.id);
    startDeleting(async () => {
      const result = await removeInvoiceLineItem(null, formData);
      setConfirmOpen(false);
      toast(result.ok ? (result.message ?? "Removed.") : result.error, result.ok ? "success" : "error");
      if (result.ok) {
        select("");
        onSaved?.();
      }
    });
  }

  function cancel() {
    setExpanded(false);
    select("");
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
            placeholder={lines.length === 0 ? "No line items on this invoice" : "Choose a line item"}
            options={lines.map((line) => ({
              value: line.id,
              label: `${line.description} — ${formatMoney(line.lineTotal)}`,
            }))}
            value={selectedId}
            onChange={(event) => select(event.target.value)}
            disabled={lines.length === 0}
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
                <Button
                  type="button"
                  variant="destructive"
                  icon={Trash2}
                  onClick={() => setConfirmOpen(true)}
                >
                  Delete
                </Button>
                <Button type="button" variant="ghostDanger" onClick={cancel}>
                  Cancel
                </Button>
                <Button type="button" variant="success" icon={Check} loading={saving} disabled={!dirty} onClick={save}>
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
        description={
          selected ? `Remove "${selected.description}" from this invoice? This can't be undone.` : ""
        }
        footer={
          <>
            <Button type="button" variant="ghostDanger" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" loading={deleting} onClick={remove}>
              Confirm
            </Button>
          </>
        }
      />
    </div>
  );
}
