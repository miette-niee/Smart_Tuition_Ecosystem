"use client";

import Link from "next/link";
import { AlertTriangle, Calendar, Eye } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { cn } from "@/lib/cn";
import {
  formatDateNumeric,
  formatMoney,
  humanise,
  invoiceDueTone,
  invoiceTone,
} from "@/lib/format";
import { startOfToday } from "@/lib/dateTime";
import type { PageMeta } from "@/services/queries/table";
import type { InvoiceRow } from "@/services/queries/admin";

const DUE_TONE_TEXT: Record<"error" | "warning" | "neutral", string> = {
  error: "text-error",
  warning: "text-warning",
  neutral: "text-secondary",
};

export function InvoicesTable({
  rows,
  meta,
  periods,
  gradeLevels,
  chronicLateThreshold,
}: {
  rows: InvoiceRow[];
  meta: PageMeta;
  periods: { value: string; label: string }[];
  gradeLevels: { value: string; label: string }[];
  chronicLateThreshold: number;
}) {
  const columns: DataColumn<InvoiceRow>[] = [
    {
      key: "student",
      header: "Student",
      sortKey: "student",
      locked: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate font-medium text-primary">
            {row.lateCount >= chronicLateThreshold && (
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0 text-error"
                aria-label={`${row.lateCount} invoices overdue or paid late`}
              />
            )}
            <Link
              href={`/admin/students/${row.studentId}?from=fees`}
              className="truncate hover:underline"
            >
              {row.student.user.name}
            </Link>
            {row.autoBilled && (
              <Badge tone="neutral" className="shrink-0">
                Auto
              </Badge>
            )}
          </p>
          <p className="truncate font-mono text-xs text-secondary">
            {row.invoiceNumber}
          </p>
        </div>
      ),
    },
    {
      key: "total",
      header: "Total",
      sortKey: "total",
      render: (row) => (
        <div className="flex flex-col items-end gap-0.5 md:items-start">
          <span className="font-medium text-primary">
            {formatMoney(row.total)}
          </span>
          {Number(row.discountAmount) > 0 && (
            <span className="text-xs text-secondary">
              after {formatMoney(row.discountAmount)} discount
            </span>
          )}
        </div>
      ),
    },
    {
      key: "due",
      header: "Due",
      sortKey: "dueDate",
      render: (row) => {
        const today = startOfToday();
        const dueToday =
          (row.status === "UNPAID" || row.status === "PARTIAL") &&
          new Date(row.dueDate).getTime() === today.getTime();
        const dueTone = invoiceDueTone(row.dueDate, row.status, today);
        return (
          <span className={cn("flex items-center gap-1.5", DUE_TONE_TEXT[dueTone])}>
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {formatDateNumeric(row.dueDate)}
            {dueToday && <Badge tone="error">Due</Badge>}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={invoiceTone[row.status]}>{humanise(row.status)}</Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      hideLabelOnMobile: true,
      hideOnMobileCard: true,
      render: (row) => (
        <div className="flex justify-end">
          <Link href={`/admin/fees/${row.id}`}>
            <Button variant="secondary" size="sm" icon={Eye}>
              View
            </Button>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      meta={meta}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/fees/${row.id}`}
      rowLabel={(row) => `Open invoice ${row.invoiceNumber}`}
      searchPlaceholder="Search student or invoice number…"
      caption="All invoices"
      filters={[
        {
          key: "status",
          label: "Status",
          allLabel: "All Statuses",
          options: [
            { value: "UNPAID", label: "Unpaid" },
            { value: "PARTIAL", label: "Partial" },
            { value: "PAID", label: "Paid" },
            { value: "OVERDUE", label: "Overdue" },
            { value: "CANCELLED", label: "Cancelled" },
          ],
        },
        {
          key: "period",
          label: "Month",
          allLabel: "All Months",
          options: periods,
        },
        {
          key: "grade",
          label: "Standard",
          allLabel: "All Standards",
          options: gradeLevels,
        },
      ]}
    />
  );
}
