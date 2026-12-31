"use client";

import { formatTime } from "@/lib/format";
import { cn } from "@/lib/cn";

export interface DateSession {
  startTime: number;
  endTime: number;
  room: string | null;
  subjectName: string;
  tutorName: string;
}

const MINUTES_PER_SLOT = 30;
const START_TIME = 8 * 60;
const END_TIME = 22 * 60;
const SLOT_COUNT = (END_TIME - START_TIME) / MINUTES_PER_SLOT;

function toIndex(minutes: number) {
  const clamped = Math.min(Math.max(minutes, START_TIME), END_TIME);
  return Math.round((clamped - START_TIME) / MINUTES_PER_SLOT);
}

function formatHour24(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

function mergeBookings(sessions: DateSession[]) {
  const sorted = [...sessions].sort((a, b) => a.startTime - b.startTime);
  const clusters: { startTime: number; endTime: number; sessions: DateSession[] }[] = [];
  for (const session of sorted) {
    const current = clusters[clusters.length - 1];
    if (current && session.startTime < current.endTime) {
      current.endTime = Math.max(current.endTime, session.endTime);
      current.sessions.push(session);
    } else {
      clusters.push({ startTime: session.startTime, endTime: session.endTime, sessions: [session] });
    }
  }
  return clusters;
}

const LEGEND = (
  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border p-3 text-sm text-secondary">
    <span className="flex items-center gap-2">
      <span className="h-3.5 w-3.5 rounded-sm bg-error" aria-hidden />
      Booked
    </span>
    <span className="flex items-center gap-2">
      <span className="h-3.5 w-3.5 rounded-sm border border-success bg-success-surface" aria-hidden />
      Selected
    </span>
    <span className="flex items-center gap-2">
      <span className="h-3.5 w-3.5 rounded-sm border border-border bg-surface" aria-hidden />
      Insufficient Time
    </span>
  </div>
);

export interface DayAvailabilityGridProps {
  rooms: { name: string; capacity: number }[];
  sessions: DateSession[];
  durationMinutes: number;
  selectedRoom: string | null;
  selectedStart: number | null;
  onPick: (room: string, startMinutes: number) => void;
}

export function DayAvailabilityGrid({
  rooms,
  sessions,
  durationMinutes,
  selectedRoom,
  selectedStart,
  onPick,
}: DayAvailabilityGridProps) {
  const hourMarks = Array.from({ length: SLOT_COUNT / 2 }, (_, i) => START_TIME + i * 60);
  const halfHourSlots = Array.from({ length: SLOT_COUNT }, (_, i) => START_TIME + i * MINUTES_PER_SLOT);

  function fits(roomName: string, startMinutes: number) {
    const endMinutes = startMinutes + durationMinutes;
    if (endMinutes > END_TIME) return false;
    return !sessions.some(
      (session) =>
        session.room === roomName &&
        startMinutes < session.endTime &&
        session.startTime < endMinutes,
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <div
        className="grid w-full"
        style={{
          gridTemplateColumns: `72px repeat(${SLOT_COUNT}, minmax(32px, 1fr))`,
          gridTemplateRows: `40px repeat(${rooms.length}, 52px)`,
        }}
      >
        <div className="border-b border-border bg-surface" style={{ gridColumn: 1, gridRow: 1 }} />
        {hourMarks.map((minutes, index) => (
          <div
            key={minutes}
            className="flex items-center justify-center border-b border-l border-border bg-surface text-xs font-medium text-secondary"
            style={{ gridColumn: `${index * 2 + 2} / span 2`, gridRow: 1 }}
          >
            {formatHour24(minutes)}
          </div>
        ))}

        {rooms.map((room, roomIndex) => (
          <div
            key={room.name}
            className="flex items-center border-t border-border px-2 text-xs font-medium text-secondary"
            style={{ gridColumn: 1, gridRow: roomIndex + 2 }}
          >
            {room.name}
          </div>
        ))}

        {rooms.map((room, roomIndex) =>
          halfHourSlots.map((minutes) => {
            const occupiedHere = sessions.some(
              (session) =>
                session.room === room.name &&
                minutes < session.endTime &&
                session.startTime < minutes + MINUTES_PER_SLOT,
            );
            if (occupiedHere) {
              return (
                <div
                  key={`${room.name}-${minutes}`}
                  className="border-t border-l border-border"
                  style={{ gridColumn: toIndex(minutes) + 2, gridRow: roomIndex + 2 }}
                />
              );
            }
            const canFit = fits(room.name, minutes);
            return (
              <button
                key={`${room.name}-${minutes}`}
                type="button"
                disabled={!canFit}
                onClick={() => onPick(room.name, minutes)}
                title={
                  canFit
                    ? `${room.name} · ${formatHour24(minutes)} · pick a ${durationMinutes}-minute start`
                    : `${room.name} · ${formatHour24(minutes)} · not enough free time for ${durationMinutes} minutes`
                }
                className={cn(
                  "border-t border-l border-border",
                  canFit
                    ? "hover:bg-success-surface"
                    : "cursor-not-allowed bg-surface",
                )}
                style={{ gridColumn: toIndex(minutes) + 2, gridRow: roomIndex + 2 }}
              />
            );
          }),
        )}

        {selectedRoom &&
          selectedStart !== null &&
          fits(selectedRoom, selectedStart) &&
          (() => {
            const rowIndex = rooms.findIndex((room) => room.name === selectedRoom);
            if (rowIndex === -1) return null;
            return (
              <div
                className="overflow-hidden rounded-md border border-success bg-success-surface px-2 py-1.5 text-xs leading-tight text-primary"
                style={{
                  gridColumn: `${toIndex(selectedStart) + 2} / ${toIndex(selectedStart + durationMinutes) + 2}`,
                  gridRow: rowIndex + 2,
                }}
                title={`Selected · ${formatHour24(selectedStart)}–${formatHour24(selectedStart + durationMinutes)}`}
              >
                <p className="truncate font-medium">Selected</p>
                <p className="truncate opacity-80">
                  {formatTime(selectedStart)}–{formatTime(selectedStart + durationMinutes)}
                </p>
              </div>
            );
          })()}

        {rooms.map((room, roomIndex) =>
          mergeBookings(sessions.filter((session) => session.room === room.name)).map(
            (cluster, index) => {
              const [single] = cluster.sessions.length === 1 ? cluster.sessions : [];
              const title = single
                ? `${single.subjectName} · ${single.tutorName} · ${formatTime(single.startTime)}–${formatTime(single.endTime)}`
                : cluster.sessions
                    .map(
                      (session) =>
                        `${session.subjectName} (${session.tutorName}) ${formatTime(session.startTime)}–${formatTime(session.endTime)}`,
                    )
                    .join(" · ");
              return (
                <div
                  key={`${room.name}-booked-${index}`}
                  className="overflow-hidden rounded-md border border-error bg-error-surface px-2 py-1.5 text-xs leading-tight text-error"
                  style={{
                    gridColumn: `${toIndex(cluster.startTime) + 2} / ${toIndex(cluster.endTime) + 2}`,
                    gridRow: roomIndex + 2,
                  }}
                  title={title}
                >
                  <p className="truncate font-medium">
                    {single ? single.subjectName : `${cluster.sessions.length} classes booked`}
                  </p>
                  <p className="truncate opacity-80">
                    {single ? single.tutorName : "Hover for details"}
                  </p>
                </div>
              );
            },
          ),
        )}
      </div>

      {LEGEND}
    </div>
  );
}
