"use client";

import { ArrowRight, Calendar, Clock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/feature/ActionForm";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { reviewSessionReplacement } from "@/services/actions/sessionReplacement";
import {
  formatDate,
  formatDateTime,
  formatTimeRange,
  humanise,
  requestTone,
} from "@/lib/format";
import { useScrollToHighlight } from "@/lib/useScrollToHighlight";
import { cn } from "@/lib/cn";
import type { SessionReplacementRow } from "@/services/queries/admin";

export function SessionReplacementsTable({
  rows,
  pending,
  highlightId,
}: {
  rows: SessionReplacementRow[];
  pending: boolean;
  highlightId?: string;
}) {
  useScrollToHighlight(highlightId);

  if (rows.length === 0) {
    return (
      <FilteredEmptyState
        filterKeys={["level", "tutor"]}
        emptyTitle={pending ? "Nothing to Sign Off" : "Nothing Here Yet"}
        emptyDescription={
          pending
            ? "Student reschedule requests land here."
            : "Requests appear here once they have been decided."
        }
      />
    );
  }

  const headers = pending
    ? ["Subject", "Missed → Attending", "Student", "Reason", ""]
    : ["Subject", "Missed → Attending", "Student", "Outcome", "Decided"];

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Session replacement (reschedule) requests</caption>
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
                  <p className="font-medium text-primary">
                    {row.originalSession.courseOffering.subject.name}
                  </p>
                  <p className="text-xs text-secondary">
                    {row.originalSession.courseOffering.tutor.user.name}
                  </p>
                </td>

                <td className="px-4 py-3 align-top">
                  <Move row={row} />
                </td>

                <td className="px-4 py-3 align-top">
                  <p className="text-primary">{row.student.user.name}</p>
                  <p className="flex items-center gap-1 text-xs text-secondary">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatDate(row.createdAt)}
                  </p>
                </td>

                {pending ? (
                  <>
                    <td className="max-w-xs px-4 py-3 align-top">
                      <p className="truncate text-secondary" title={row.reason ?? ""}>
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
                      <Badge tone={requestTone[row.status]}>{humanise(row.status)}</Badge>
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
                      {row.reviewedBy && <p className="text-xs">by {row.reviewedBy.name}</p>}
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
                <p className="font-medium text-primary">
                  {row.originalSession.courseOffering.subject.name}
                </p>
                <p className="text-xs text-secondary">
                  {row.originalSession.courseOffering.tutor.user.name}
                </p>
              </div>
              {!pending && <Badge tone={requestTone[row.status]}>{humanise(row.status)}</Badge>}
            </div>

            <div className="mt-2">
              <Move row={row} />
            </div>

            <p className="mt-2 text-xs text-secondary">
              Requested by {row.student.user.name}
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
    </>
  );
}

function Move({ row }: { row: SessionReplacementRow }) {
  return (
    <div className="flex flex-col gap-1 text-sm whitespace-nowrap">
      <span className="flex items-center gap-1.5 text-secondary">
        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatDate(row.originalSession.date)}{" "}
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatTimeRange(row.originalSession.startTime, row.originalSession.endTime)}
      </span>
      <span className="flex items-center gap-1.5 text-primary">
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatDate(row.substituteSession.date)}{" "}
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatTimeRange(row.substituteSession.startTime, row.substituteSession.endTime)}
        {row.substituteSession.courseOffering.room
          ? ` · ${row.substituteSession.courseOffering.room.name}`
          : ""}
      </span>
    </div>
  );
}

function Decide({ id }: { id: string }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <ActionButton
        action={reviewSessionReplacement}
        fields={{ id, decision: "APPROVED" }}
        label="Approve"
        icon="check"
        variant="success"
      />
      <ActionButton
        action={reviewSessionReplacement}
        fields={{ id, decision: "REJECTED" }}
        label="Reject"
        icon="reject"
        variant="danger"
        confirm="Reject this reschedule request? A decision cannot be changed — the student would have to raise a new one."
      />
    </div>
  );
}
