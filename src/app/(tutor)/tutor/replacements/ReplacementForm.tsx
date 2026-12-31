"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Calendar, Clock, GraduationCap, Send } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Input";
import { MetaItem } from "@/components/ui/MetaItem";
import { ActionForm } from "@/components/feature/ActionForm";
import { DayAvailabilityGrid, type DateSession } from "@/components/feature/DayAvailabilityGrid";
import { requestReplacement } from "@/services/actions/replacement";
import { fetchSessionsOnDate } from "@/services/actions/scheduling";
import {
  DAY_NAMES,
  formatDate,
  formatTime,
  formatTimeRange,
  minutesToTime,
  timeToMinutes,
} from "@/lib/format";
import type { getReschedulableSessions } from "@/services/queries/tutor";
import { FilterBar } from "@/components/ui/FilterBar";
import { toDateKey } from "@/lib/dateTime";

type Session = Awaited<ReturnType<typeof getReschedulableSessions>>[number];

export function ReplacementForm({
  sessions,
  rooms,
  initialSessionId,
}: {
  sessions: Session[];
  rooms: { name: string; capacity: number }[];
  initialSessionId?: string;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(
    (initialSessionId && sessions.some((s) => s.id === initialSessionId)
      ? initialSessionId
      : sessions[0]?.id) ?? null,
  );
  const selected = sessions.find((session) => session.id === selectedId) ?? null;
  const durationMinutes = selected ? selected.endTime - selected.startTime : 90;

  const [proposedDate, setProposedDate] = useState(() => toDateKey(new Date()));
  const [startTime, setStartTime] = useState("16:00");
  const [endTime, setEndTime] = useState(minutesToTime(timeToMinutes("16:00") + durationMinutes));
  const [selectedRoom, setSelectedRoom] = useState<string | null>(
    selected?.courseOffering.room?.name ?? null,
  );
  const [sessionsOnDate, setSessionsOnDate] = useState<DateSession[]>([]);
  const [, startTransition] = useTransition();

  function loadDate(value: string) {
    if (!value) {
      setSessionsOnDate([]);
      return;
    }
    startTransition(async () => {
      const result = await fetchSessionsOnDate(value);
      setSessionsOnDate(result);
    });
  }

  useEffect(() => {
    startTransition(async () => {
      const result = await fetchSessionsOnDate(proposedDate);
      setSessionsOnDate(result);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectSession(session: Session) {
    setSelectedId(session.id);
    setSelectedRoom(session.courseOffering.room?.name ?? null);
    setEndTime(minutesToTime(timeToMinutes(startTime) + (session.endTime - session.startTime)));
  }

  function handleDateChange(value: string) {
    setProposedDate(value);
    loadDate(value);
  }

  function pickStart(room: string, minutes: number) {
    setSelectedRoom(room);
    setStartTime(minutesToTime(minutes));
    setEndTime(minutesToTime(minutes + durationMinutes));
  }

  const [standardFilter, setStandardFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");

  const standardOptions = [
    ...new Map(
      sessions.map((session) => [
        session.courseOffering.subject.gradeLevel.id,
        {
          value: session.courseOffering.subject.gradeLevel.id,
          label: session.courseOffering.subject.gradeLevel.label,
        },
      ]),
    ).values(),
  ];
  const subjectOptions = [
    ...new Map(
      sessions.map((session) => [
        session.courseOffering.subject.name,
        { value: session.courseOffering.subject.name, label: session.courseOffering.subject.name },
      ]),
    ).values(),
  ];
  const filteredSessions = sessions.filter(
    (session) =>
      (!standardFilter || session.courseOffering.subject.gradeLevel.id === standardFilter) &&
      (!subjectFilter || session.courseOffering.subject.name === subjectFilter),
  );

  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  const roomClash = selectedRoom
    ? sessionsOnDate.find(
        (session) =>
          session.room === selectedRoom &&
          startMinutes < session.endTime &&
          session.startTime < endMinutes,
      )
    : undefined;

  if (sessions.length === 0) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            title="Nothing to Reschedule"
            description="Every one of your classes already has a pending replacement request, or none are eligible right now."
          />
        </CardBody>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader
          title="Choose a Class"
          description="Your timetable — pick the session that needs to move."
        />
        <FilterBar>
          <Select
            label="Standard"
            placeholder="All"
            options={standardOptions}
            value={standardFilter}
            onChange={(event) => setStandardFilter(event.target.value)}
            className="w-40"
          />
          <Select
            label="Subject"
            placeholder="All"
            options={subjectOptions}
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
            className="w-40"
          />
        </FilterBar>
        <CardBody className="pt-0">
          {filteredSessions.length === 0 ? (
            <EmptyState
              title="No Classes Match Those Filters"
              description="Clear a filter to see more of your timetable."
            />
          ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSessions.map((session) => {
              const isSelected = session.id === selectedId;
              return (
                <li key={session.id}>
                  <button
                    type="button"
                    onClick={() => selectSession(session)}
                    aria-pressed={isSelected}
                    className={`flex h-full w-full flex-col items-start justify-between gap-3 rounded-lg border p-3 text-left ${
                      isSelected ? "border-secondary bg-surface" : "border-border transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                    }`}
                  >
                    <div className="min-w-0 w-full">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-primary">
                            {session.courseOffering.subject.name}
                          </p>
                          <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                            <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                            {session.courseOffering.subject.gradeLevel.label}
                          </span>
                        </div>
                        {isSelected && <Badge tone="success">Selected</Badge>}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                        <MetaItem icon={Calendar}>
                          {DAY_NAMES[session.date.getUTCDay()]} {formatDate(session.date)}
                        </MetaItem>
                        <MetaItem icon={Clock}>
                          {formatTimeRange(session.startTime, session.endTime)}
                        </MetaItem>
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="New Date & Time" />
        <CardBody>
          <ActionForm
            action={requestReplacement}
            submitLabel="Send for Approval"
            submitIcon={Send}
            errorTitle="Could not send the request"
            onSuccess={() => router.push("/tutor/replacements")}
            extraValid={!roomClash}
          >
            {({ fieldErrors }) => (
              <>
                <input type="hidden" name="originalSessionId" value={selectedId ?? ""} />
                <input type="hidden" name="proposedRoom" value={selectedRoom ?? ""} />
                {fieldErrors?.originalSessionId && (
                  <p className="text-sm text-error">{fieldErrors.originalSessionId}</p>
                )}

                <DatePicker
                  label="New Date"
                  name="proposedDate"
                  value={proposedDate}
                  onChange={(event) => handleDateChange(event.target.value)}
                  required
                  error={fieldErrors?.proposedDate}
                />

                <div className="flex flex-col gap-2">
                  <p className="flex flex-wrap items-center gap-1 text-sm font-medium text-primary">
                    Room Availability
                    <span className="inline-flex items-center gap-1 font-normal text-secondary">
                      — every tutor&rsquo;s sessions on
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatDate(proposedDate)}
                    </span>
                  </p>
                  {rooms.length === 0 ? (
                    <p className="rounded-lg border border-border bg-surface p-3 text-sm text-secondary">
                      No rooms are set up yet — an admin adds them from Settings.
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-secondary">
                        Click the timetable to select a reservation time.
                      </p>
                      <DayAvailabilityGrid
                        rooms={rooms}
                        sessions={sessionsOnDate}
                        selectedRoom={selectedRoom}
                        durationMinutes={durationMinutes}
                        selectedStart={startMinutes}
                        onPick={pickStart}
                      />
                    </>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <DatePicker
                    mode="time"
                    label="From"
                    name="proposedStartTime"
                    value={startTime}
                    onChange={(event) => setStartTime(event.target.value)}
                    min="08:00"
                    max="22:00"
                    required
                    error={fieldErrors?.proposedStartTime}
                  />
                  <DatePicker
                    mode="time"
                    label="To"
                    name="proposedEndTime"
                    value={endTime}
                    onChange={(event) => setEndTime(event.target.value)}
                    min="08:00"
                    max="22:00"
                    required
                    error={fieldErrors?.proposedEndTime}
                  />
                </div>
                {roomClash && (
                  <p className="flex flex-wrap items-center gap-1 text-sm text-error">
                    {selectedRoom} is already booked for {roomClash.subjectName} (
                    {roomClash.tutorName}) from
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatTime(roomClash.startTime)} to{" "}
                    {formatTime(roomClash.endTime)} — pick a different time.
                  </p>
                )}

                {selected && (
                  <div className="rounded-lg border border-border bg-surface p-3 text-sm">
                    <p className="font-medium text-primary">
                      {selected.courseOffering.subject.name}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-secondary">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatDate(selected.date)}
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatTimeRange(selected.startTime, selected.endTime)}
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatDate(proposedDate)}
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatTimeRange(timeToMinutes(startTime), timeToMinutes(endTime))}
                    </p>
                  </div>
                )}

                <Textarea label="Reason" name="reason" rows={3} />
              </>
            )}
          </ActionForm>
        </CardBody>
      </Card>
    </>
  );
}
