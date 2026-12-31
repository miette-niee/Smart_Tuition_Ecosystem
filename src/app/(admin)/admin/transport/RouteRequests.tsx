"use client";

import { ArrowRight, Calendar } from "lucide-react";
import { Pagination, usePagedRows } from "@/components/ui/Pagination";
import { ActionButton } from "@/components/feature/ActionForm";
import { reviewRouteChange } from "@/services/actions/transport";
import { formatDate } from "@/lib/format";

export interface RouteRequestRow {
  id: string;
  driverName: string;
  currentRouteName: string | null;
  requestedRouteName: string | null;
  requestedRouteTakenBy: string | null;
  reason: string;
  createdAt: Date;
}

export function RouteRequests({ rows: allRows }: { rows: RouteRequestRow[] }) {
  const { pageRows: rows, page, setPage, totalPages, from, to, total } =
    usePagedRows(allRows);

  if (allRows.length === 0) return null;

  return (
    <div className="rounded-lg border border-warning/30 bg-warning-surface p-4">
      <p className="text-sm font-medium text-warning">
        {allRows.length} driver{allRows.length === 1 ? "" : "s"} asking to
        change route
      </p>

      <div className="mt-3 hidden overflow-x-auto rounded-lg border border-border bg-bg md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Route change requests</caption>
          <thead>
            <tr className="border-b border-border bg-surface">
              {["Driver", "Route Change", "Reason", "Asked", ""].map(
                (header) => (
                  <th
                    key={header}
                    scope="col"
                    className="px-4 py-2.5 text-left text-xs font-medium text-secondary"
                  >
                    {header}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-border last:border-b-0"
              >
                <td className="px-4 py-3 align-top font-medium text-primary">
                  {row.driverName}
                </td>
                <td className="px-4 py-3 align-top">
                  <RouteChange row={row} />
                </td>
                <td className="max-w-xs px-4 py-3 align-top">
                  <p className="truncate text-secondary" title={row.reason}>
                    {row.reason || "—"}
                  </p>
                </td>
                <td className="px-4 py-3 align-top whitespace-nowrap text-secondary">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatDate(row.createdAt)}
                  </span>
                </td>
                <td className="px-4 py-3 align-top">
                  <Decide row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mt-3 flex flex-col gap-2 md:hidden">
        {rows.map((row) => (
          <li
            key={row.id}
            className="rounded-lg border border-border bg-bg p-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-primary">
                {row.driverName}
              </p>

              <div className="mt-1">
                <RouteChange row={row} />
              </div>

              <p className="mt-1 text-sm text-secondary">{row.reason}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-secondary">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Asked {formatDate(row.createdAt)}
              </p>
            </div>

            <div className="mt-3 border-t border-border pt-3">
              <Decide row={row} />
            </div>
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
    </div>
  );
}

function RouteChange({ row }: { row: RouteRequestRow }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="flex flex-wrap items-center gap-1.5">
        <span className="text-secondary">
          {row.currentRouteName ?? "No route"}
        </span>
        <ArrowRight
          className="h-3.5 w-3.5 shrink-0 text-secondary"
          aria-hidden
        />
        <span className="text-primary">
          {row.requestedRouteName ?? "Off the roster"}
        </span>
      </p>
      {row.requestedRouteTakenBy && (
        <p className="text-xs text-warning">
          {row.requestedRouteTakenBy} drives that route today — approving leaves
          them without one.
        </p>
      )}
    </div>
  );
}

function Decide({ row }: { row: RouteRequestRow }) {
  return (
    <div className="flex flex-wrap gap-2 md:justify-end">
      <ActionButton
        action={reviewRouteChange}
        fields={{ id: row.id, decision: "APPROVED" }}
        label="Approve"
        icon="check"
        variant="success"
        confirm={
          row.requestedRouteTakenBy
            ? `Move ${row.driverName} onto that route? ${row.requestedRouteTakenBy} comes off it and will have no route until you assign one.`
            : undefined
        }
      />
      <ActionButton
        action={reviewRouteChange}
        fields={{ id: row.id, decision: "REJECTED" }}
        label="Decline"
        icon="reject"
        variant="danger"
        confirm={`Decline ${row.driverName}'s route request? They will need to ask again if they still want the change.`}
      />
    </div>
  );
}
