"use client";

import Link from "next/link";
import { Clock, Hand } from "lucide-react";
import { ActionButton } from "@/components/feature/ActionForm";
import { reviewCoverRequest } from "@/services/actions/mc";
import { formatDateTime } from "@/lib/format";
import type { CoverRequestRow } from "@/services/queries/cover";

export function Volunteers({ requests }: { requests: CoverRequestRow[] }) {
  if (requests.length === 0) return null;

  return (
    <div className="rounded-lg border border-success/30 bg-success-surface p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-success">
        <Hand className="h-4 w-4 shrink-0" aria-hidden />
        {requests.length} tutor{requests.length === 1 ? " has" : "s have"}{" "}
        offered
      </p>

      <ul className="mt-3 flex flex-col gap-3">
        {requests.map((request) => (
          <li
            key={request.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-bg p-4"
          >
            <div className="min-w-0">
              <Link
                href={`/admin/users/${request.tutor.user.id}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                {request.tutor.user.name}
              </Link>
              {request.note && (
                <p className="mt-1.5 text-sm text-secondary">{request.note}</p>
              )}
              <p className="mt-1.5 flex items-center gap-1 text-xs text-secondary">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Offered {formatDateTime(request.createdAt)}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <ActionButton
                action={reviewCoverRequest}
                fields={{ id: request.id, decision: "APPROVED" }}
                label="Accept"
                icon="check"
                variant="success"
              />
              <ActionButton
                action={reviewCoverRequest}
                fields={{ id: request.id, decision: "REJECTED" }}
                label="Decline"
                icon="reject"
                variant="danger"
                confirm={`Decline ${request.tutor.user.name}'s offer to cover this class?`}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NoVolunteers() {
  return (
    <p className="text-xs text-secondary">
      Nobody has offered yet. Tutors see this class on their own Cover Board, or
      you can assign somebody directly below.
    </p>
  );
}
