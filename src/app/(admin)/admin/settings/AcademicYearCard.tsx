"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { ActionButton } from "@/components/feature/ActionForm";
import { runYearEndRolloverAction } from "@/services/actions/admin";
import type { RolloverStatus } from "@/services/rollover";

export function AcademicYearCard({ status }: { status: RolloverStatus }) {
  const [showLockHint, setShowLockHint] = useState(false);
  const locked = status.due && !status.canRunToday;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2 text-sm">
        <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden />
        <p className="text-primary">
          {status.due ? (
            <>
              <span className="font-medium text-warning">{status.year}</span>{" "}
              has not been rolled over yet — every active student&apos;s current
              enrolments will end, their Standard moves up one level (or they
              graduate off the top one), and any MC application still pending for a{" "}
              {status.year} date is rejected.
            </>
          ) : (
            <>
              Up to date — {status.lastRolledOver} was the last year rolled over.
            </>
          )}
        </p>
      </div>
      <div className="flex justify-end">
        <div
          className="relative inline-flex"
          onMouseEnter={() => locked && setShowLockHint(true)}
          onMouseLeave={() => setShowLockHint(false)}
        >
          <ActionButton
            action={runYearEndRolloverAction}
            fields={{}}
            label={`Run Year-End Rollover${status.due ? ` for ${status.year}` : ""}`}
            icon="reactivate"
            variant="secondary"
            size="md"
            disabled={!status.due || !status.canRunToday}
            confirm={`Roll over ${status.year}? This ends every active student's current enrolments, bumps or graduates their Standard, and rejects pending MC applications dated in ${status.year}. This cannot be undone.`}
          />
          {locked && showLockHint && (
            <span
              role="tooltip"
              className="absolute top-full right-0 z-30 mt-2 w-56 rounded-lg border border-border bg-bg p-2.5 text-xs leading-relaxed font-normal text-primary shadow-sm"
            >
              Unlocks on 31 December — the year-end rollover only runs on that day.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
