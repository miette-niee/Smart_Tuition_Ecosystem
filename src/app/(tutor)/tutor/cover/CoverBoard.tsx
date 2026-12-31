"use client";

import { useState } from "react";
import { CalendarClock, GraduationCap, MapPin, Users } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton, ActionForm } from "@/components/feature/ActionForm";
import { applyToCover, withdrawCoverRequest } from "@/services/actions/mc";
import { DAY_NAMES, formatDate, formatTimeRange, humanise } from "@/lib/format";
import type { OpenCoverSlot } from "@/services/queries/cover";

export function CoverBoard({ slots }: { slots: OpenCoverSlot[] }) {
  const [applyingTo, setApplyingTo] = useState<string | null>(null);

  if (slots.length === 0) {
    return (
      <EmptyState
        title="No Classes Need Cover"
        description="When a tutor's leave is approved, the classes it affects appear here for anyone free to pick up."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {slots.map((slot) => {
        const applying = applyingTo === slot.id;
        const mine = slot.myRequest;

        return (
          <li
            key={slot.id}
            className={cn(
              "rounded-lg border p-4",
              slot.clashes ? "border-border bg-surface" : "border-border",
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-primary">
                  {slot.subject}
                  <span className="inline-flex items-center gap-1.5 text-xs font-normal text-secondary">
                    <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                    {slot.gradeLevel}
                  </span>
                  {slot.teachesSubject && !slot.clashes && (
                    <Badge tone="success">You teach this subject</Badge>
                  )}
                </p>

                <p className="mt-1 flex items-center gap-2 text-sm text-secondary">
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {DAY_NAMES[slot.date.getUTCDay()]} {formatDate(slot.date)} ·{" "}
                  {formatTimeRange(slot.startTime, slot.endTime)}
                </p>
                {slot.room && (
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-secondary">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {slot.room}
                  </p>
                )}
                <p className="mt-0.5 flex items-center gap-2 text-xs text-secondary">
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {slot.students} student{slot.students === 1 ? "" : "s"} ·{" "}
                  {slot.absentTutor} is on {slot.leaveLabel.toLowerCase()}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-2">
                {mine ? (
                  <>
                    <Badge
                      tone={
                        mine.status === "APPROVED"
                          ? "success"
                          : mine.status === "REJECTED"
                            ? "error"
                            : "warning"
                      }
                    >
                      {mine.status === "PENDING"
                        ? "Applied"
                        : humanise(mine.status)}
                    </Badge>
                    {slot.clashes && (
                      <Badge tone="error">Now clashes with your timetable</Badge>
                    )}
                  </>
                ) : slot.clashes ? (
                  <Badge tone="neutral">You teach at this hour</Badge>
                ) : slot.otherApplicants > 0 ? (
                  <Badge tone="warning">
                    {slot.otherApplicants} already applied
                  </Badge>
                ) : null}

                {mine?.status === "PENDING" && (
                  <ActionButton
                    action={withdrawCoverRequest}
                    fields={{ id: mine.id }}
                    label="Withdraw"
                    icon="undo"
                    variant="ghostDanger"
                  />
                )}

                {!slot.clashes && !mine && !applying && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setApplyingTo(slot.id)}
                  >
                    Offer to Cover
                  </Button>
                )}
              </div>
            </div>

            {applying && (
              <div className="mt-3 border-t border-border pt-3">
                <ActionForm
                  action={applyToCover}
                  submitLabel="Send Offer"
                  submitVariant="success"
                  errorTitle="Could not apply"
                  onSuccess={() => setApplyingTo(null)}
                  footer={
                    <Button
                      type="button"
                      variant="ghostDanger"
                      onClick={() => setApplyingTo(null)}
                    >
                      Cancel
                    </Button>
                  }
                >
                  <input type="hidden" name="coverId" value={slot.id} />
                  <Input
                    label="Note for the Admin"
                    name="note"
                    hint="Anything the admin should know before deciding."
                  />
                </ActionForm>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
