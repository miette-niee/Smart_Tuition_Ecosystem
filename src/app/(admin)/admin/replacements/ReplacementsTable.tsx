"use client";

import Link from "next/link";
import { ArrowRight, Calendar, Clock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Pagination, CLIENT_PAGE_SIZE, usePagedRows } from "@/components/ui/Pagination";
import { ActionButton } from "@/components/feature/ActionForm";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { reviewReplacementRequest } from "@/services/actions/replacement";
import {
  formatDate,
  formatDateTime,
  formatTimeRange,
  humanise,
  requestTone,
} from "@/lib/format";
import { useScrollToHighlight } from "@/lib/useScrollToHighlight";
import { cn } from "@/lib/cn";
import type { ReplacementRow } from "@/services/queries/admin";

export function ReplacementsTable({
  rows: allRows,
  pending,
  highlightId,
}: {
  rows: ReplacementRow[];
  pending: boolean;
  highlightId?: string;
}) {
  useScrollToHighlight(highlightId);

  const highlightIndex = highlightId
    ? allRows.findIndex((row) => row.id === highlightId)
    : -1;
  const { pageRows: rows, page, setPage, totalPages, from, to, total } =
    usePagedRows(allRows, {
      initialPage:
        highlightIndex >= 0
          ? Math.floor(highlightIndex / CLIENT_PAGE_SIZE) + 1
          : 1,
    });

  if (allRows.length === 0) {
    return (
      <FilteredEmptyState
        filterKeys={["level", "tutor"]}
        emptyTitle={pending ? "Nothing to Sign Off" : "Nothing Here Yet"}
        emptyDescription={
          pending
            ? "Tutor and student replacement requests land here."
            : "Requests appear here once they have been decided."
        }
      />
    );
  }

  const headers = pending
    ? ["Subject", "Move", "Requested by", "Reason", ""]
    : ["Subject", "Move", "Requested by", "Outcome", "Decided"];

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Replacement class requests</caption>
          <thead>
            <tr className="border-b border-border bg-surface">
              {headers.map((header) => (
                <th
                  key={header}
                  scope="col"
                  className="px-4 py-2.5 text-left text-xs font-medium text-secondary"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                id={`row-${row.id}`}
                className={cn(
                  "border-b border-border last:border-b-0",
                  row.id === highlightId && "bg-action/10",
                )}
              >
                <td className="px-4 py-3 align-top">
                  <Link
                    href={`/admin/classes/${row.originalSession.courseOffering.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {row.originalSession.courseOffering.subject.name}
                  </Link>
                </td>

                <td className="px-4 py-3 align-top">
                  <Move row={row} />
                </td>

                <td className="px-4 py-3 align-top">
                  <Link
                    href={`/admin/users/${row.requestedBy.id}`}
                    className="text-primary hover:underline"
                  >
                    {row.requestedBy.name}
                  </Link>
                  <p className="flex items-center gap-1 text-xs text-secondary">
                    {humanise(row.requestedBy.role)} ·{" "}
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatDate(row.createdAt)}
                  </p>
                </td>

                {pending ? (
                  <>
                    <td className="max-w-xs px-4 py-3 align-top">
                      <p
                        className="truncate text-secondary"
                        title={row.reason ?? ""}
                      >
                        {row.reason || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <Decide id={row.id} />
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-4 py-3 align-top">
                      <Badge tone={requestTone[row.status]}>
                        {humanise(row.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap text-secondary">
                      {row.reviewedAt ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {formatDateTime(row.reviewedAt)}
                        </span>
                      ) : (
                        "—"
                      )}
                      {row.reviewedBy && (
                        <p className="text-xs">by {row.reviewedBy.name}</p>
                      )}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => (
          <li
            key={row.id}
            id={`row-${row.id}`}
            className={cn("rounded-lg border border-border p-4", row.id === highlightId && "bg-action/10")}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  href={`/admin/classes/${row.originalSession.courseOffering.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {row.originalSession.courseOffering.subject.name}
                </Link>
              </div>
              {!pending && (
                <Badge tone={requestTone[row.status]}>
                  {humanise(row.status)}
                </Badge>
              )}
            </div>

            <div className="mt-2">
              <Move row={row} />
            </div>

            <p className="mt-2 text-xs text-secondary">
              Requested by{" "}
              <Link href={`/admin/users/${row.requestedBy.id}`} className="hover:underline">
                {row.requestedBy.name}
              </Link>
              {row.reason ? ` · ${row.reason}` : ""}
            </p>

            {pending && (
              <div className="mt-3 border-t border-border pt-3">
                <Decide id={row.id} />
              </div>
            )}
          </li>
        ))}
      </ul>

      <Pagination
        page={page}
        totalPages={totalPages}
        from={from}
        to={to}
        total={total}
        onChange={setPage}
      />
    </>
  );
}

function Move({ row }: { row: ReplacementRow }) {
  return (
    <div className="flex flex-col gap-1 text-sm whitespace-nowrap">
      <span className="flex items-center gap-1.5 text-secondary line-through">
        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatDate(row.originalSession.date)}{" "}
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatTimeRange(
          row.originalSession.startTime,
          row.originalSession.endTime,
        )}
      </span>
      <span className="flex items-center gap-1.5 text-primary">
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatDate(row.proposedDate)}{" "}
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatTimeRange(row.proposedStartTime, row.proposedEndTime)}
      </span>
    </div>
  );
}

function Decide({ id }: { id: string }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <ActionButton
        action={reviewReplacementRequest}
        fields={{ id, decision: "APPROVED" }}
        label="Approve"
        icon="check"
        variant="success"
      />
      <ActionButton
        action={reviewReplacementRequest}
        fields={{ id, decision: "REJECTED" }}
        label="Reject"
        icon="reject"
        variant="danger"
        confirm="Reject this replacement request? A decision cannot be changed — the tutor would have to raise a new one."
      />
    </div>
  );
}
