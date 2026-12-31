"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Search, Users } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Select";
import { Input, Textarea } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { recordFamilyPayment } from "@/services/actions/billing";
import { formatDateNumeric, formatMoney, monthLabel } from "@/lib/format";
import { useActionResult } from "@/lib/useActionResult";
import { FilterBar } from "@/components/ui/FilterBar";

interface FamilyInvoice {
  id: string;
  invoiceNumber: string;
  period: string;
  total: number;
  dueDate: Date;
  status: string;
}

interface Family {
  parentId: string;
  parentName: string;
  parentEmail: string;
  children: { studentId: string; name: string; invoices: FamilyInvoice[] }[];
}

export function FamilyPaymentForm({
  families,
  paymentMethods,
}: {
  families: Family[];
  paymentMethods: { value: string; label: string }[];
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Family | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [, formAction, pending] = useActionResult(recordFamilyPayment, {
    onSuccess: () => {
      setSelected(null);
      setChecked(new Set());
    },
  });

  const filtered = useMemo(() => {
    if (!query.trim()) return families;
    const needle = query.trim().toLowerCase();
    return families.filter(
      (family) =>
        family.parentName.toLowerCase().includes(needle) ||
        family.children.some((child) => child.name.toLowerCase().includes(needle)),
    );
  }, [families, query]);

  function toggle(invoiceId: string) {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(invoiceId)) next.delete(invoiceId);
      else next.add(invoiceId);
      return next;
    });
  }

  if (families.length === 0) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            title="No Family Has More Than One Child Owing Fees Right Now"
            description="This screen only applies when two or more of one parent's children have an outstanding invoice."
          />
        </CardBody>
      </Card>
    );
  }

  if (!selected) {
    return (
      <Card>
        <CardHeader
          title="Choose a Family"
          description="Only parents with more than one child, and at least one outstanding invoice, are listed."
        />
        <FilterBar>
          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
              aria-hidden
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              aria-label="Search"
              className="h-11 w-full rounded-lg border border-border bg-field pl-9 pr-3 text-sm text-primary placeholder:text-secondary"
            />
          </div>
        </FilterBar>
        <CardBody className="pt-0">
          {filtered.length === 0 ? (
            <EmptyState
              title="No Families Match That Search"
              description="Clear the search to see the full list."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {filtered.map((family) => {
                const totalOwing = family.children.reduce(
                  (sum, child) =>
                    sum + child.invoices.reduce((s, invoice) => s + invoice.total, 0),
                  0,
                );
                return (
                  <li key={family.parentId}>
                    <button
                      type="button"
                      onClick={() => setSelected(family)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4 text-left transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-medium text-primary">
                          <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {family.parentName}
                        </p>
                        <p className="mt-0.5 text-xs text-secondary">
                          {family.children.map((child) => child.name).join(", ")}
                        </p>
                      </div>
                      <Badge tone="warning">{formatMoney(totalOwing)} owing</Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    );
  }

  const chosenInvoices = selected.children.flatMap((child) =>
    child.invoices
      .filter((invoice) => checked.has(invoice.id))
      .map((invoice) => ({ ...invoice, childName: child.name })),
  );
  const total = chosenInvoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const canSubmit = chosenInvoices.length >= 2;

  return (
    <Card>
      <CardHeader
        title={selected.parentName}
        description="Tick every invoice this payment settles, then record how the family paid."
        action={
          <Button
            type="button"
            variant="secondary"
            icon={ArrowLeft}
            onClick={() => {
              setSelected(null);
              setChecked(new Set());
            }}
          >
            Choose a Different Family
          </Button>
        }
      />
      <form action={formAction}>
        <CardBody>
          <div className="flex flex-col gap-4">
            {selected.children.map((child) => (
              <div key={child.studentId}>
                <p className="text-sm font-medium text-primary">{child.name}</p>
                {child.invoices.length === 0 ? (
                  <p className="mt-1 text-sm text-secondary">Nothing outstanding.</p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-2">
                    {child.invoices.map((invoice) => (
                      <li key={invoice.id}>
                        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop">
                          <span className="flex items-center gap-4">
                            <input
                              type="checkbox"
                              name="invoiceIds"
                              value={invoice.id}
                              checked={checked.has(invoice.id)}
                              onChange={() => toggle(invoice.id)}
                            />
                            <span>
                              <span className="block text-sm text-primary">
                                {monthLabel(invoice.period)}
                              </span>
                              <span className="block text-xs text-secondary">
                                {invoice.invoiceNumber} · due {formatDateNumeric(invoice.dueDate)}
                              </span>
                            </span>
                          </span>
                          <span className="font-medium text-primary tabular-nums">
                            {formatMoney(invoice.total)}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            <div className="flex items-center justify-between rounded-lg bg-surface p-3 text-sm">
              <span className="text-secondary">
                {chosenInvoices.length} invoice{chosenInvoices.length === 1 ? "" : "s"} selected
              </span>
              <span className="font-semibold text-primary">{formatMoney(total)}</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="How the Family Paid"
                name="paymentMethodId"
                required
                placeholder="Choose a method"
                options={paymentMethods}
              />
              <Input label="Reference (Optional)" name="reference" placeholder="Bank ref / receipt no." />
            </div>
            <Textarea label="Note (Optional)" name="note" />
          </div>
        </CardBody>
        <div className="flex justify-end gap-2 px-4 pb-4">
          <Button type="submit" loading={pending} disabled={!canSubmit}>
            Record Payment for {chosenInvoices.length || 0} Invoices
          </Button>
        </div>
      </form>
    </Card>
  );
}
