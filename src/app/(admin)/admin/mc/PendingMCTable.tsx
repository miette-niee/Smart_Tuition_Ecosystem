"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Calendar, Clock, Columns3, Paperclip } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Pagination, CLIENT_PAGE_SIZE, usePagedRows } from "@/components/ui/Pagination";
import { ReviewMCForm } from "./ReviewMCForm";
import { daysWaiting, needsAttention } from "@/services/leave/rules";
import { formatDate, formatDateTime, humanise } from "@/lib/format";
import { useScrollToHighlight } from "@/lib/useScrollToHighlight";
import { cn } from "@/lib/cn";

const COLUMNS = [
  { key: "dates", header: "Dates" },
  { key: "reason", header: "Reason" },
  { key: "waiting", header: "Waiting" },
] as const;
type ColumnKey = (typeof COLUMNS)[number]["key"];

export interface PendingMCRow {
  id: string;
  applicantId: string;
  applicantName: string;
  applicantRole: string;
  onBehalfOfName: string | null;
  dateFrom: Date;
  dateTo: Date;
  dayPart: string;
  reason: string;
  attachmentUrl: string | null;
  categoryLabel: string | null;
  leaveTypeLabel: string | null;
  createdAt: Date;
}

export function PendingMCTable({
  rows: allRows,
  highlightId,
  toolbarLeading,
}: {
  rows: PendingMCRow[];
  highlightId?: string;
  toolbarLeading?: React.ReactNode;
}) {
  const [hidden, setHidden] = useState<Set<ColumnKey>>(new Set());
  const [columnsOpen, setColumnsOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);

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

  useScrollToHighlight(highlightId);

  useEffect(() => {
    if (!columnsOpen) return;
    function onClickOutside(event: MouseEvent) {
      if (!columnsRef.current?.contains(event.target as Node)) {
        setColumnsOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [columnsOpen]);

  function toggleColumn(key: ColumnKey) {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        {toolbarLeading}
        <div className="relative ml-auto shrink-0" ref={columnsRef}>
          <Button
            variant="secondary"
            icon={Columns3}
            onClick={() => setColumnsOpen((open) => !open)}
            aria-expanded={columnsOpen}
          >
            Columns
          </Button>

          {columnsOpen && (
            <div className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-border bg-bg p-1">
              {COLUMNS.map((column) => (
                <label
                  key={column.key}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-sm text-primary hover:bg-surface"
                >
                  <input
                    type="checkbox"
                    checked={!hidden.has(column.key)}
                    onChange={() => toggleColumn(column.key)}
                    className="h-4 w-4 accent-[var(--color-action)]"
                  />
                  {column.header}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">MC applications awaiting a decision</caption>
          <thead>
            <tr className="border-b border-border bg-surface">
              {[
                { key: null, header: "Applicant" },
                ...COLUMNS,
                { key: null, header: "" },
              ].map(
                (column, index) =>
                  (!column.key || !hidden.has(column.key)) && (
                    <th
                      key={column.key ?? `locked-${index}`}
                      scope="col"
                      className="px-4 py-2.5 text-left text-xs font-medium text-secondary"
                    >
                      {column.header}
                    </th>
                  ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const waiting = daysWaiting(row.createdAt);
              const chase = needsAttention(row.createdAt);

              return (
                <Fragment key={row.id}>
                  <tr
                    id={`row-${row.id}`}
                    className={cn("border-b border-border", row.id === highlightId && "bg-action/10")}
                  >
                    <td className="px-4 py-3 align-top">
                      <Link
                        href={`/admin/users/${row.applicantId}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {row.applicantName}
                      </Link>
                      <p className="text-xs text-secondary">
                        {humanise(row.applicantRole)}
                        {row.onBehalfOfName && ` · for ${row.onBehalfOfName}`}
                      </p>
                    </td>

                    {!hidden.has("dates") && (
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <p className="flex items-center gap-1 text-primary">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          <span className="text-xs text-secondary">From </span>
                          {formatDate(row.dateFrom)}
                          <span className="text-xs text-secondary"> to </span>
                          {formatDate(row.dateTo)}
                        </p>
                        <p className="text-xs text-secondary">
                          {row.dayPart !== "FULL" ? `${row.dayPart} only · ` : ""}
                          {row.leaveTypeLabel ?? row.categoryLabel ?? "No category"}
                        </p>
                      </td>
                    )}

                    {!hidden.has("reason") && (
                      <td className="max-w-xs px-4 py-3 align-top">
                        <p className="truncate text-primary" title={row.reason}>
                          {row.reason}
                        </p>
                        {row.attachmentUrl && (
                          <a
                            href={row.attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary underline"
                          >
                            <Paperclip className="h-3 w-3" aria-hidden />
                            Attachment
                          </a>
                        )}
                      </td>
                    )}

                    {!hidden.has("waiting") && (
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <Badge tone={chase ? "error" : "warning"}>
                          {waiting} day{waiting === 1 ? "" : "s"}
                        </Badge>
                        <p className="mt-1 flex items-center gap-1 text-xs text-secondary">
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {formatDateTime(row.createdAt)}
                        </p>
                      </td>
                    )}

                    <td className="px-4 py-3 align-top">
                      <ReviewMCForm id={row.id} compact />
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => {
          const waiting = daysWaiting(row.createdAt);
          const chase = needsAttention(row.createdAt);
          return (
            <li
              key={row.id}
              id={`row-${row.id}`}
              className={cn("rounded-lg border border-border p-4", row.id === highlightId && "bg-action/10")}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/admin/users/${row.applicantId}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {row.applicantName}
                  </Link>
                  <p className="text-xs text-secondary">
                    {humanise(row.applicantRole)}
                    {row.onBehalfOfName && ` · for ${row.onBehalfOfName}`}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-primary">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="text-xs text-secondary">From </span>
                    {formatDate(row.dateFrom)}
                    <span className="text-xs text-secondary"> to </span>
                    {formatDate(row.dateTo)}
                    {row.dayPart !== "FULL" && ` · ${row.dayPart} only`}
                  </p>
                  <p className="mt-1 text-sm text-secondary">{row.reason}</p>
                </div>
                <Badge tone={chase ? "error" : "warning"}>
                  {waiting} day{waiting === 1 ? "" : "s"}
                </Badge>
              </div>
              <div className="mt-3 border-t border-border pt-3">
                <ReviewMCForm id={row.id} />
              </div>
            </li>
          );
        })}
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
