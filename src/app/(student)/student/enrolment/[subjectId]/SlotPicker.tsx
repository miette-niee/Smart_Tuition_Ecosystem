"use client";

import { useMemo, useState } from "react";
import { Building2, Check, Clock, Repeat, User, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { ActionForm } from "@/components/feature/ActionForm";
import { Textarea } from "@/components/ui/Input";
import {
  WeeklyTimetableGrid,
  type TimetableBlock,
} from "@/components/feature/WeeklyTimetableGrid";
import { enrolInCourse } from "@/services/actions/enrolment";
import { requestClassChange } from "@/services/actions/classChange";
import { DAY_NAMES, formatMoney, formatTimeRange } from "@/lib/format";
import type { SubjectSlot } from "@/services/queries/student";
import { cn } from "@/lib/cn";

const ANY = "";

export function SlotPicker({
  subjectName,
  slots,
  existingSchedule,
  enrolledElsewhereId,
  pendingChangeRequest,
}: {
  subjectName: string;
  slots: SubjectSlot[];
  existingSchedule: { dayOfWeek: number; startTime: number; endTime: number; label: string }[];
  enrolledElsewhereId: string | null;
  pendingChangeRequest: boolean;
}) {
  const [day, setDay] = useState(ANY);
  const [tutor, setTutor] = useState(ANY);
  const [chosen, setChosen] = useState<SubjectSlot | null>(null);
  const [changingTo, setChangingTo] = useState<SubjectSlot | null>(null);

  const currentSlot = enrolledElsewhereId
    ? (slots.find((slot) => slot.id === enrolledElsewhereId) ?? null)
    : null;

  const gridBlocks: TimetableBlock[] = [
    ...existingSchedule.map((session, index) => ({
      id: `existing-${index}`,
      dayOfWeek: session.dayOfWeek,
      startTime: session.startTime,
      endTime: session.endTime,
      label: session.label,
      variant: "existing" as const,
    })),
    ...slots
      .filter((slot) => !slot.enrolled)
      .map((slot) => ({
        id: slot.id,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        label: subjectName,
        variant: (slot.clashesWith ? "clash" : "candidate") as TimetableBlock["variant"],
      })),
  ];

  const dayOptions = useMemo(() => {
    const days = [...new Set(slots.map((slot) => slot.dayOfWeek))].sort();
    return [
      { value: ANY, label: "Any day" },
      ...days.map((value) => ({
        value: String(value),
        label: DAY_NAMES[value],
      })),
    ];
  }, [slots]);

  const tutorOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const slot of slots) seen.set(slot.tutorId, slot.tutorName);
    return [
      { value: ANY, label: "Any tutor" },
      ...[...seen].map(([value, label]) => ({ value, label })),
    ];
  }, [slots]);

  const visible = slots.filter(
    (slot) =>
      (day === ANY || slot.dayOfWeek === Number(day)) &&
      (tutor === ANY || slot.tutorId === tutor),
  );

  return (
    <>
      {gridBlocks.length > 0 && (
        <div className="mb-4">
          <WeeklyTimetableGrid blocks={gridBlocks} />
        </div>
      )}

      {currentSlot && (
        <p className="mb-4 flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-3 text-sm text-secondary">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          You&apos;re enrolled in {subjectName} on {DAY_NAMES[currentSlot.dayOfWeek]}{" "}
          {formatTimeRange(currentSlot.startTime, currentSlot.endTime)}. Pick a
          different slot below to request moving to it instead.
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Select
            label="Day"
            value={day}
            onChange={(event) => setDay(event.target.value)}
            options={dayOptions}
          />
        </div>
        <div className="w-40">
          <Select
            label="Tutor"
            value={tutor}
            onChange={(event) => setTutor(event.target.value)}
            options={tutorOptions}
          />
        </div>
        {(day !== ANY || tutor !== ANY) && (
          <Button
            variant="secondary"
            onClick={() => {
              setDay(ANY);
              setTutor(ANY);
            }}
          >
            Clear
          </Button>
        )}
        <p className="ml-auto text-sm text-secondary">
          {visible.length} of {slots.length} class
          {slots.length === 1 ? "" : "es"}
        </p>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Nothing Matches Those Filters"
          description="Try a different search term, or clear the filters."
        />
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {visible.map((slot) => {
            const full = slot.seatsLeft === 0;
            const blocked = full || slot.clashesWith !== null;
            const isChangeTarget = enrolledElsewhereId && !slot.enrolled;

            return (
              <li
                key={slot.id}
                className={cn(
                  "flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3",
                  slot.enrolled
                    ? "border-success/40 bg-success-surface"
                    : "border-border",
                )}
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-primary">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {DAY_NAMES[slot.dayOfWeek]}{" "}
                    {formatTimeRange(slot.startTime, slot.endTime)}
                    {!slot.enrolled && !isChangeTarget && (
                      <Badge tone={blocked ? "error" : "success"}>
                        {blocked ? "Ineligible" : "Eligible"}
                      </Badge>
                    )}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                    <MetaItem icon={User}>{slot.tutorName}</MetaItem>
                    {slot.room && <MetaItem icon={Building2}>{slot.room}</MetaItem>}
                  </p>
                  {slot.clashesWith && !slot.enrolled && !isChangeTarget && (
                    <p className="mt-1 text-sm text-error">
                      Clashes with {slot.clashesWith} in your timetable.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 text-xs text-secondary">
                    <Users className="h-3.5 w-3.5" aria-hidden />
                    {full ? "Full" : `${slot.seatsLeft} left`}
                  </span>

                  {slot.enrolled ? (
                    <Badge tone="success">
                      <Check className="mr-1 inline h-3 w-3" aria-hidden />
                      Enrolled
                    </Badge>
                  ) : isChangeTarget ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={Repeat}
                      disabled={full || pendingChangeRequest}
                      onClick={() => setChangingTo(slot)}
                    >
                      {pendingChangeRequest
                        ? "Request Pending"
                        : full
                          ? "Full"
                          : "Change Class"}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={blocked}
                      onClick={() => setChosen(slot)}
                    >
                      Enroll
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={chosen !== null}
        onClose={() => setChosen(null)}
        title="Confirm Enrolment"
      >
        {chosen && (
          <ActionForm
            action={enrolInCourse}
            submitLabel="Confirm"
            submitIcon={Check}
            onSuccess={() => setChosen(null)}
          >
            <input type="hidden" name="courseOfferingId" value={chosen.id} />

            <dl className="flex flex-col gap-2 rounded-lg border border-border p-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-secondary">Subject</dt>
                <dd className="text-right font-medium text-primary">
                  {subjectName}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-secondary">When</dt>
                <dd className="inline-flex items-center justify-end gap-1 text-right text-primary">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {DAY_NAMES[chosen.dayOfWeek]}{" "}
                  {formatTimeRange(chosen.startTime, chosen.endTime)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-secondary">Tutor</dt>
                <dd className="text-right text-primary">{chosen.tutorName}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-border pt-2">
                <dt className="text-secondary">Fee</dt>
                <dd className="text-right font-medium text-primary">
                  {formatMoney(chosen.feePerTerm)}
                  <span className="font-normal text-secondary"> / term</span>
                </dd>
              </div>
            </dl>

            <p className="text-sm text-secondary">
              The center invoices this at the start of each term. Dropping the
              class later does not adjust an invoice already issued.
            </p>
          </ActionForm>
        )}
      </Modal>

      <Modal
        open={changingTo !== null}
        onClose={() => setChangingTo(null)}
        title="Request a Class Change"
      >
        {changingTo && currentSlot && (
          <ActionForm
            action={requestClassChange}
            submitLabel="Send Request"
            submitIcon={Repeat}
            submitVariant="success"
            errorTitle="Could not send that"
            onSuccess={() => setChangingTo(null)}
          >
            {({ fieldErrors }) => (
              <>
                <input type="hidden" name="fromCourseOfferingId" value={currentSlot.id} />
                <input type="hidden" name="toCourseOfferingId" value={changingTo.id} />

                <dl className="flex flex-col gap-2 rounded-lg border border-border p-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-secondary">Currently</dt>
                    <dd className="inline-flex items-center justify-end gap-1 text-right text-primary">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {DAY_NAMES[currentSlot.dayOfWeek]}{" "}
                      {formatTimeRange(currentSlot.startTime, currentSlot.endTime)}
                      {" · "}
                      {currentSlot.tutorName}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-border pt-2">
                    <dt className="text-secondary">Move to</dt>
                    <dd className="inline-flex items-center justify-end gap-1 text-right font-medium text-primary">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {DAY_NAMES[changingTo.dayOfWeek]}{" "}
                      {formatTimeRange(changingTo.startTime, changingTo.endTime)}
                      {" · "}
                      {changingTo.tutorName}
                    </dd>
                  </div>
                </dl>

                <p className="text-sm text-secondary">
                  An admin checks this against your timetable and the new
                  class&apos;s availability — check with the front desk first
                  if you&apos;re not sure it will fit.
                </p>

                <Textarea
                  label="Reason"
                  name="reason"
                  hint="Why you'd like to change — the admin sees this."
                  error={fieldErrors?.reason}
                />
              </>
            )}
          </ActionForm>
        )}
      </Modal>
    </>
  );
}
