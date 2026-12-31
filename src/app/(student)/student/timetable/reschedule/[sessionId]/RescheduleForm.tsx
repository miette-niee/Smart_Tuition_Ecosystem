"use client";

import { useMemo, useState } from "react";
import { Calendar, CalendarDays, Clock, DoorOpen, Send, User, Users } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Textarea } from "@/components/ui/Input";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { cn } from "@/lib/cn";
import { DAY_NAMES, formatDateMonth, formatTime } from "@/lib/format";
import { requestSessionReplacement } from "@/services/actions/sessionReplacement";
import type { MakeupSession } from "@/services/queries/student";

export function RescheduleForm({
  sessionId,
  slots,
  crossTutorOffered,
}: {
  sessionId: string;
  slots: MakeupSession[];
  crossTutorOffered: boolean;
}) {
  const [selected, setSelected] = useState<MakeupSession | null>(null);
  const [day, setDay] = useState("");

  const daysPresent = useMemo(
    () => [...new Set(slots.map((slot) => slot.date.getUTCDay()))].sort(
      (a, b) => a - b,
    ),
    [slots],
  );

  const filtered =
    day === "" ? slots : slots.filter((slot) => String(slot.date.getUTCDay()) === day);

  return (
    <Card>
      <CardHeader
        title="Pick a Replacement Session"
        description={
          crossTutorOffered
            ? "Your own tutor has nothing free soon enough, so other tutors' sessions of this subject are included too."
            : "Other sessions of this subject with your tutor that still have a seat free."
        }
      />
      <CardBody className="flex flex-col gap-5">
        {slots.length === 0 ? (
          <EmptyState
            title="No Sessions with Room in the Next 4 Weeks"
            description="Message the center directly to arrange something else."
          />
        ) : (
          <>
            <div className="flex gap-1.5 overflow-x-auto border-b border-border">
              <button
                type="button"
                onClick={() => setDay("")}
                className={cn(
                  "-mb-px min-h-11 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap",
                  day === ""
                    ? "border-secondary text-primary"
                    : "border-transparent text-secondary hover:text-primary",
                )}
              >
                All Days
              </button>
              {daysPresent.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDay(String(value))}
                  className={cn(
                    "-mb-px min-h-11 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap",
                    day === String(value)
                      ? "border-secondary text-primary"
                      : "border-transparent text-secondary hover:text-primary",
                  )}
                >
                  {DAY_NAMES[value]}
                </button>
              ))}
            </div>

            <div className="grid max-h-[28rem] grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((slot) => {
                const active = selected?.sessionId === slot.sessionId;
                return (
                  <button
                    key={slot.sessionId}
                    type="button"
                    onClick={() => setSelected(slot)}
                    className={cn(
                      "relative flex flex-col items-start gap-2.5 rounded-xl border p-4 text-left transition",
                      active ? "border-secondary" : "border-border hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                    )}
                  >
                    <MetaItem icon={CalendarDays}>
                      <span className="text-sm font-medium text-primary">
                        {DAY_NAMES[slot.date.getUTCDay()]}, {formatDateMonth(slot.date)}
                      </span>
                    </MetaItem>

                    <MetaItem icon={Clock}>
                      <span className="text-sm text-secondary">
                        {formatTime(slot.startTime)}–{formatTime(slot.endTime)}
                      </span>
                    </MetaItem>

                    {!slot.ownTutor && (
                      <MetaItem icon={User}>
                        <span className="text-sm text-secondary">{slot.tutorName}</span>
                      </MetaItem>
                    )}

                    {slot.room && (
                      <MetaItem icon={DoorOpen}>
                        <span className="text-sm text-secondary">{slot.room}</span>
                      </MetaItem>
                    )}

                    <MetaItem icon={Users}>
                      <span className="text-sm text-secondary">
                        {slot.seatsLeft} seat{slot.seatsLeft === 1 ? "" : "s"} left
                      </span>
                    </MetaItem>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <ActionForm
          action={requestSessionReplacement}
          submitLabel="Send Request"
          submitIcon={Send}
          submitVariant="success"
          errorTitle="Could not send the request"
          requiredFields={{ reason: "a reason" }}
          extraValid={Boolean(selected)}
        >
          {({ fieldErrors }) => (
            <>
              <input type="hidden" name="originalSessionId" value={sessionId} />
              <input
                type="hidden"
                name="substituteSessionId"
                value={selected ? selected.sessionId : ""}
              />

              {selected ? (
                <p className="flex flex-wrap items-center gap-1 text-sm text-primary">
                  <span className="font-semibold">Selected:</span>
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {DAY_NAMES[selected.date.getUTCDay()]}, {formatDateMonth(selected.date)}
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {formatTime(selected.startTime)}–
                  {formatTime(selected.endTime)}
                  {!selected.ownTutor && ` with ${selected.tutorName}`}
                </p>
              ) : (
                slots.length > 0 && (
                  <p className="text-xs text-error">Pick a session above.</p>
                )
              )}

              <Textarea
                label="Reason"
                name="reason"
                rows={3}
                hint="Your tutor and the admin both see this."
                error={fieldErrors?.reason}
              />
            </>
          )}
        </ActionForm>
      </CardBody>
    </Card>
  );
}
