"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionForm } from "@/components/feature/ActionForm";
import { saveCourseOffering } from "@/services/actions/timetable";
import { DAY_OPTIONS, minutesToTime, timeToMinutes } from "@/lib/format";
import { DayAvailabilityGrid } from "@/components/feature/DayAvailabilityGrid";

const WEEKDAY_OPTIONS = DAY_OPTIONS.filter((option) => option.value !== "0");

export interface OfferingDraft {
  id: string;
  name: string | null;
  subjectId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  capacity: number;
  room: string;
  feePerTerm: number;
}

export interface RoomOption {
  name: string;
  capacity: number;
}

export interface RoomBooking {
  dayOfWeek: number;
  startTime: number;
  endTime: number;
  room: string;
  subjectName: string;
  tutorName: string;
}

export function ClassOfferingForm({
  subjects,
  rooms,
  roomBookings,
  offering,
}: {
  subjects: { id: string; name: string; gradeLevelId: string; gradeLevelLabel: string }[];
  rooms: RoomOption[];
  roomBookings: RoomBooking[];
  offering?: OfferingDraft;
}) {
  const router = useRouter();
  const editing = Boolean(offering);
  const startingSubject = subjects.find((s) => s.id === offering?.subjectId);
  const [gradeLevelId, setGradeLevelId] = useState(startingSubject?.gradeLevelId ?? "");

  const [dayOfWeek, setDayOfWeek] = useState(String(offering?.dayOfWeek ?? 1));
  const [startTime, setStartTime] = useState(offering?.startTime ?? "16:00");
  const [endTime, setEndTime] = useState(offering?.endTime ?? "17:30");
  const [room, setRoom] = useState(offering?.room ?? "");

  const gradeLevelOptions = [
    ...new Map(
      subjects.map((subject) => [
        subject.gradeLevelId,
        { value: subject.gradeLevelId, label: subject.gradeLevelLabel },
      ]),
    ).values(),
  ];
  const subjectOptions = gradeLevelId
    ? subjects
        .filter((subject) => subject.gradeLevelId === gradeLevelId)
        .map((subject) => ({ value: subject.id, label: subject.name }))
    : [];

  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  const durationMinutes = Math.max(endMinutes - startMinutes, 30);
  const day = Number(dayOfWeek);
  const dayBookings = roomBookings.filter((booking) => booking.dayOfWeek === day);
  const roomClash = room
    ? dayBookings.find(
        (booking) =>
          booking.room === room &&
          startMinutes < booking.endTime &&
          booking.startTime < endMinutes,
      )
    : undefined;

  function pickStart(pickedRoom: string, minutes: number) {
    setRoom(pickedRoom);
    setStartTime(minutesToTime(minutes));
    setEndTime(minutesToTime(minutes + durationMinutes));
  }

  return (
    <>
      <PageHeader
        back={
          <Link
            href={editing ? "/tutor/timetable" : "/tutor/classes"}
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {editing ? "Timetable" : "Class Streams"}
          </Link>
        }
        title={editing ? "Edit Class" : "New Class"}
        description="A weekly slot. Sessions are generated from it for each date."
      />

      {subjects.length === 0 ? (
        <EmptyState
          title="You Are Not Approved to Teach Any Subject Yet"
          description="Apply above — an admin needs to approve it before a class can be created."
        />
      ) : (
      <ActionForm
        action={saveCourseOffering}
        submitLabel={editing ? "Save Changes" : "Create Class"}
        submitIcon={editing ? Check : undefined}
        submitVariant="success"
        errorTitle="Could not save the class"
        onSuccess={() => router.push("/tutor/timetable")}
        requireDirty={editing}
        extraValid={!roomClash}
        footer={
          <Link href="/tutor/timetable">
            <Button type="button" variant="ghostDanger">
              Cancel
            </Button>
          </Link>
        }
      >
        {({ fieldErrors }) => (
          <>
            {offering && <input type="hidden" name="id" value={offering.id} />}
            <input
              type="hidden"
              name="feePerTerm"
              value={offering?.feePerTerm ?? 0}
            />
            <input type="hidden" name="room" value={room} />

            <Input
              label="Class Name"
              name="name"
              defaultValue={offering?.name ?? ""}
              hint="Leave blank and it's just called by its subject, e.g. Mathematics."
              error={fieldErrors?.name}
            />

            {editing ? (
              <>
                <Input
                  label="Standard"
                  disabled
                  defaultValue={startingSubject?.gradeLevelLabel ?? ""}
                  hint="Can't be changed after a class is created."
                />
                <Input
                  label="Subject"
                  disabled
                  defaultValue={startingSubject?.name ?? ""}
                  hint="Can't be changed after a class is created."
                />
                <input type="hidden" name="subjectId" value={offering!.subjectId} />
              </>
            ) : (
              <>
                <Select
                  label="Standard"
                  value={gradeLevelId}
                  options={gradeLevelOptions}
                  placeholder="Choose a Standard"
                  onChange={(event) => setGradeLevelId(event.target.value)}
                />

                <Select
                  label="Subject"
                  name="subjectId"
                  options={subjectOptions}
                  placeholder={gradeLevelId ? "Choose a subject" : "Choose a Standard first"}
                  defaultValue={offering?.subjectId}
                  disabled={subjectOptions.length === 0}
                  required
                  error={fieldErrors?.subjectId}
                />
              </>
            )}

            <Select
              label="Day"
              name="dayOfWeek"
              options={WEEKDAY_OPTIONS}
              value={dayOfWeek}
              onChange={(event) => setDayOfWeek(event.target.value)}
              required
              error={fieldErrors?.dayOfWeek}
            />

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-primary">
                Room Availability{" "}
                <span className="font-normal text-secondary">
                  — every tutor&rsquo;s classes on {WEEKDAY_OPTIONS.find((o) => o.value === dayOfWeek)?.label}
                </span>
              </p>
              {rooms.length === 0 ? (
                <p className="rounded-lg border border-border bg-surface p-3 text-sm text-secondary">
                  No rooms are set up yet — an admin adds them from Settings.
                </p>
              ) : (
                <>
                  <p className="text-sm text-secondary">
                    Click the timetable to select a room and start time.
                  </p>
                  <DayAvailabilityGrid
                    rooms={rooms}
                    sessions={dayBookings}
                    selectedRoom={room || null}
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
                label="Starts"
                name="startTime"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                min="08:00"
                max="22:00"
                hint="Between 8:00AM and 10:00PM."
                required
                error={fieldErrors?.startTime}
              />
              <DatePicker
                mode="time"
                label="Ends"
                name="endTime"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                min="08:00"
                max="22:00"
                hint="Between 8:00AM and 10:00PM."
                required
                error={fieldErrors?.endTime}
              />
            </div>
            {roomClash && (
              <p className="text-sm text-error">
                {room} is already booked for {roomClash.subjectName} ({roomClash.tutorName}
                ) at that time — pick a different room or time.
              </p>
            )}
            {!roomClash && !room && (
              <p className="text-sm text-secondary">Pick a room from the timetable above.</p>
            )}
            {fieldErrors?.room && <p className="text-sm text-error">{fieldErrors.room}</p>}

            <Input
              label="Capacity"
              name="capacity"
              type="number"
              min={1}
              defaultValue={offering?.capacity ?? 15}
              required
              error={fieldErrors?.capacity}
            />
          </>
        )}
      </ActionForm>
      )}
    </>
  );
}
