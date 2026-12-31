"use client";

import Link from "next/link";
import { ArrowRight, Clock, GraduationCap } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/feature/ActionForm";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { reviewClassChange } from "@/services/actions/classChange";
import {
  DAY_NAMES,
  formatDateTime,
  formatTimeRange,
  humanise,
  requestTone,
} from "@/lib/format";
import { useScrollToHighlight } from "@/lib/useScrollToHighlight";
import { cn } from "@/lib/cn";
import type { ClassChangeRow } from "@/services/queries/admin";

export function ClassChangesTable({
  rows,
  pending,
  highlightId,
}: {
  rows: ClassChangeRow[];
  pending: boolean;
  highlightId?: string;
}) {
  useScrollToHighlight(highlightId);

  if (rows.length === 0) {
    return (
      <FilteredEmptyState
        filterKeys={["level", "subject"]}
        emptyTitle={pending ? "Nothing to Sign Off" : "Nothing Here Yet"}
        emptyDescription={
          pending
            ? "Requests to move between slots of the same subject land here."
            : "Requests appear here once they have been decided."
        }
      />
    );
  }

  const headers = pending
    ? ["Student", "Subject", "Move", "Reason", ""]
    : ["Student", "Subject", "Move", "Outcome", "Decided"];

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Class change requests</caption>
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
                    href={`/admin/students/${row.student.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {row.student.user.name}
                  </Link>
                </td>

                <td className="px-4 py-3 align-top">
                  <p className="text-primary">{row.fromCourseOffering.subject.name}</p>
                  <p className="inline-flex items-center gap-1.5 text-xs text-secondary">
                    <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                    {row.fromCourseOffering.subject.gradeLevel.label}
                  </p>
                </td>

                <td className="px-4 py-3 align-top">
                  <Move row={row} />
                </td>

                {pending ? (
                  <>
                    <td className="max-w-xs px-4 py-3 align-top">
                      <p className="truncate text-secondary" title={row.reason}>
                        {row.reason}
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
                <p className="font-medium text-primary">{row.student.user.name}</p>
                <p className="text-xs text-secondary">
                  {row.fromCourseOffering.subject.name}
                </p>
              </div>
              {!pending && (
                <Badge tone={requestTone[row.status]}>{humanise(row.status)}</Badge>
              )}
            </div>

            <div className="mt-2">
              <Move row={row} />
            </div>

            <p className="mt-2 text-xs text-secondary">{row.reason}</p>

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

function Move({ row }: { row: ClassChangeRow }) {
  return (
    <div className="flex flex-col gap-1 text-sm whitespace-nowrap">
      <span className="flex items-center gap-1.5 text-secondary line-through">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {DAY_NAMES[row.fromCourseOffering.dayOfWeek]}{" "}
        {formatTimeRange(row.fromCourseOffering.startTime, row.fromCourseOffering.endTime)}
        {" · "}
        <Link
          href={`/admin/users/${row.fromCourseOffering.tutor.user.id}`}
          className="hover:underline"
        >
          {row.fromCourseOffering.tutor.user.name}
        </Link>
      </span>
      <span className="flex items-center gap-1.5 text-primary">
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {DAY_NAMES[row.toCourseOffering.dayOfWeek]}{" "}
        {formatTimeRange(row.toCourseOffering.startTime, row.toCourseOffering.endTime)}
        {" · "}
        <Link
          href={`/admin/users/${row.toCourseOffering.tutor.user.id}`}
          className="hover:underline"
        >
          {row.toCourseOffering.tutor.user.name}
        </Link>
      </span>
    </div>
  );
}

function Decide({ id }: { id: string }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <ActionButton
        action={reviewClassChange}
        fields={{ id, decision: "APPROVED" }}
        label="Approve"
        icon="check"
        variant="success"
      />
      <ActionButton
        action={reviewClassChange}
        fields={{ id, decision: "REJECTED" }}
        label="Reject"
        icon="reject"
        variant="danger"
        confirm="Reject this class change request? A decision cannot be changed — the student would have to raise a new one."
      />
    </div>
  );
}
