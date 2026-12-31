"use client";

import { useState } from "react";
import type { InvoiceStatus } from "@prisma/client";
import { Calendar, FileText, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Table, type Column } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { InvoiceBreakdown } from "@/components/feature/InvoiceBreakdown";
import { MetaItem } from "@/components/ui/MetaItem";
import {
  formatDate,
  formatMoney,
  humanise,
  invoiceTone,
  monthLabel,
} from "@/lib/format";

export interface HistoryInvoice {
  id: string;
  period: string;
  total: number;
  dueDate: string;
  status: InvoiceStatus;
  paidAt: string | null;
  note: string | null;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  lines: { id: string; description: string; lineTotal: number }[];
}

export function PaymentHistoryTable({
  invoices,
}: {
  invoices: HistoryInvoice[];
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = invoices.find((invoice) => invoice.id === openId) ?? null;

  const columns: Column<HistoryInvoice>[] = [
    {
      key: "period",
      header: "Period",
      render: (row) => (
        <button
          type="button"
          onClick={() => setOpenId(row.id)}
          className="font-medium text-primary hover:underline"
        >
          {monthLabel(row.period)}
        </button>
      ),
    },
    { key: "amount", header: "Amount", render: (row) => formatMoney(row.total) },
    {
      key: "due",
      header: "Due",
      render: (row) => (
        <MetaItem icon={Calendar}>{formatDate(new Date(row.dueDate))}</MetaItem>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={invoiceTone[row.status]}>{humanise(row.status)}</Badge>
      ),
    },
    {
      key: "paid",
      header: "Paid On",
      render: (row) =>
        row.paidAt ? (
          <MetaItem icon={Calendar}>{formatDate(new Date(row.paidAt))}</MetaItem>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <>
      <Table
        columns={columns}
        rows={invoices}
        rowKey={(row) => row.id}
        caption="Past invoices"
        empty={
          <EmptyState
            title="No Past Invoices"
            description="Invoices appear here once a billing period closes."
          />
        }
      />

      <Modal
        open={open !== null}
        onClose={() => setOpenId(null)}
        title={open ? monthLabel(open.period) : ""}
      >
        {open && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-3xl font-semibold text-primary">
                  {formatMoney(open.total)}
                </p>
                <p className="mt-1 flex items-center gap-1 text-sm text-secondary">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Due {formatDate(new Date(open.dueDate))}
                </p>
              </div>
              <Badge tone={invoiceTone[open.status]}>
                {humanise(open.status)}
              </Badge>
            </div>

            <InvoiceBreakdown
              lines={open.lines}
              discountAmount={open.discountAmount}
              taxRate={open.taxRate}
              taxAmount={open.taxAmount}
              total={open.total}
            />

            {open.note && (
              <p className="rounded-md bg-surface p-3 text-sm text-secondary">
                {open.note}
              </p>
            )}

            <div className="flex gap-2">
              <a href={`/api/student/invoices/${open.id}/pdf?type=invoice`} download className="flex-1">
                <Button type="button" variant="secondary" icon={FileText} className="w-full">
                  Download Invoice
                </Button>
              </a>
              {open.status === "PAID" && (
                <a href={`/api/student/invoices/${open.id}/pdf?type=receipt`} download className="flex-1">
                  <Button type="button" variant="secondary" icon={Receipt} className="w-full">
                    Download Receipt
                  </Button>
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
