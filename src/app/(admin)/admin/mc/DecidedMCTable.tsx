"use client";

import Link from "next/link";
import { Calendar } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { ActionButton } from "@/components/feature/ActionForm";
import { reopenMCApplication } from "@/services/actions/mc";
import { formatDate, humanise, requestTone } from "@/lib/format";
import type { PageMeta } from "@/services/queries/table";
import type { MCRowFull } from "@/services/queries/admin";

export function DecidedMCTable({
  rows,
  meta,
  toolbarLeading,
}: {
  rows: MCRowFull[];
  meta: PageMeta;
  toolbarLeading?: React.ReactNode;
}) {
  const columns: DataColumn<MCRowFull>[] = [
    {
      key: "applicant",
      header: "Applicant",
      sortKey: "applicant",
      locked: true,
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/admin/users/${row.applicant.id}`}
            className="block truncate font-medium text-primary hover:underline"
          >
            {row.applicant.name}
          </Link>
          <p className="truncate text-xs text-secondary">
            {humanise(row.applicantRole)}
            {row.onBehalfOfName ? ` · for ${row.onBehalfOfName}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "dates",
      header: "Dates",
      sortKey: "dateFrom",
      render: (row) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {formatDate(row.dateFrom)} – {formatDate(row.dateTo)}
        </span>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (row) => (
        <span className="text-secondary">{row.category?.label ?? "—"}</span>
      ),
    },
    {
      key: "status",
      header: "Decision",
      render: (row) => (
        <Badge tone={requestTone[row.status]}>{humanise(row.status)}</Badge>
      ),
    },
    {
      key: "reviewer",
      header: "Reviewed By",
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-secondary">
          {row.reviewedBy?.name ?? "—"}
          {row.reviewedAt && (
            <>
              {" · "}
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {formatDate(row.reviewedAt)}
            </>
          )}
        </span>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      defaultHidden: true,
      render: (row) => (
        <span className="text-secondary">{row.reason}</span>
      ),
    },
    {
      key: "note",
      header: "Admin Note",
      render: (row) => (
        <span className="text-secondary">
          {row.reviewNote ?? "—"}
          {row.autoRejected && (
            <Badge tone="neutral" className="ml-2">
              Closed automatically
            </Badge>
          )}
        </span>
      ),
    },
    {
      key: "days",
      header: "Days",
      defaultHidden: true,
      render: (row) => (
        <span className="text-secondary">
          {row.daysDeducted === null ? "—" : row.daysDeducted}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      hideLabelOnMobile: true,
      render: (row) => (
        <div className="flex justify-end">
          <ActionButton
            action={reopenMCApplication}
            fields={{ id: row.id }}
            label="Reopen"
            icon="undo"
            variant="secondary"
            confirm={`Put ${row.applicant.name}'s application back to pending? Any leave deducted is returned and the excused classes are undone.`}
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      toolbarLeading={toolbarLeading}
      columns={columns}
      rows={rows}
      meta={meta}
      rowKey={(row) => row.id}
      caption="Decided MC applications"
      hideSearch
    />
  );
}
