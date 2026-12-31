"use client";

import { DAY_NAMES, formatTime } from "@/lib/format";
import { cn } from "@/lib/cn";

export interface TimetableBlock {
  id: string;
  dayOfWeek: number;
  startTime: number;
  endTime: number;
  label: string;
  variant: "existing" | "candidate" | "clash";
}

const MINUTES_PER_COL = 30;
const START_TIME = 8 * 60;
const END_TIME = 22 * 60;
const COL_COUNT = (END_TIME - START_TIME) / MINUTES_PER_COL;

const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0];

const VARIANT_STYLE: Record<"existing" | "candidate" | "clashed", string> = {
  existing: "border-border bg-surface text-primary",
  candidate: "border-success/40 bg-success-surface text-primary",
  clashed: "border-error bg-error-surface text-error",
};

function overlaps(a: TimetableBlock, b: TimetableBlock) {
  return (
    a.dayOfWeek === b.dayOfWeek && a.startTime < b.endTime && b.startTime < a.endTime
  );
}

function toCol(minutes: number) {
  const clamped = Math.min(Math.max(minutes, START_TIME), END_TIME);
  return Math.round((clamped - START_TIME) / MINUTES_PER_COL) + 2;
}

function formatHour24(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

export function WeeklyTimetableGrid({ blocks }: { blocks: TimetableBlock[] }) {
  if (blocks.length === 0) return null;

  const existingBlocks = blocks.filter((b) => b.variant === "existing");
  const clashBlocks = blocks.filter((b) => b.variant === "clash");
  const candidateBlocks = blocks.filter((b) => b.variant === "candidate");

  const attachedClashIds = new Set<string>();
  const clashedExistingIds = new Set<string>();
  for (const clash of clashBlocks) {
    const target = existingBlocks.find((existing) => overlaps(existing, clash));
    if (target) {
      attachedClashIds.add(clash.id);
      clashedExistingIds.add(target.id);
    }
  }
  const unattachedClashBlocks = clashBlocks.filter((b) => !attachedClashIds.has(b.id));

  const hourMarks = Array.from(
    { length: COL_COUNT / 2 },
    (_, i) => START_TIME + i * 60,
  );

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <div
        className="grid w-full"
        style={{
          gridTemplateColumns: `56px repeat(${COL_COUNT}, minmax(32px, 1fr))`,
          gridTemplateRows: `40px repeat(${WEEK_DAYS.length}, 52px)`,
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

        {WEEK_DAYS.map((day, index) => (
          <div
            key={day}
            className="flex items-center border-t border-border px-3 text-sm font-medium text-secondary"
            style={{ gridColumn: 1, gridRow: index + 2 }}
          >
            {DAY_NAMES[day].slice(0, 3)}
          </div>
        ))}
        {WEEK_DAYS.map((_, dayIndex) =>
          Array.from({ length: COL_COUNT }, (_, col) => (
            <div
              key={`${dayIndex}-${col}`}
              className="border-t border-l border-border"
              style={{ gridColumn: col + 2, gridRow: dayIndex + 2 }}
            />
          )),
        )}

        {[...existingBlocks, ...candidateBlocks].map((block) => {
          const dayIndex = WEEK_DAYS.indexOf(block.dayOfWeek);
          if (dayIndex === -1) return null;
          const clashed = block.variant === "existing" && clashedExistingIds.has(block.id);
          return (
            <div
              key={block.id}
              className={cn(
                "overflow-hidden rounded-md border px-2 py-1.5 text-xs leading-tight",
                VARIANT_STYLE[clashed ? "clashed" : (block.variant as "existing" | "candidate")],
              )}
              style={{
                gridColumn: `${toCol(block.startTime)} / ${toCol(block.endTime)}`,
                gridRow: dayIndex + 2,
              }}
              title={
                clashed
                  ? `${block.label} · clashes with a slot you're considering`
                  : `${block.label} · ${formatTime(block.startTime)}–${formatTime(block.endTime)}`
              }
            >
              <p className="truncate font-medium">{block.label}</p>
              <p className="mt-1 truncate opacity-80">
                {formatTime(block.startTime)}–{formatTime(block.endTime)}
              </p>
            </div>
          );
        })}

        {unattachedClashBlocks.map((block) => {
          const dayIndex = WEEK_DAYS.indexOf(block.dayOfWeek);
          if (dayIndex === -1) return null;
          return (
            <div
              key={block.id}
              className="overflow-hidden rounded-md border border-error bg-error-surface px-2 py-1.5 text-xs leading-tight text-error"
              style={{
                gridColumn: `${toCol(block.startTime)} / ${toCol(block.endTime)}`,
                gridRow: dayIndex + 2,
              }}
              title={block.label}
            >
              <p className="truncate font-medium">{block.label}</p>
              <p className="mt-1 truncate opacity-80">
                {formatTime(block.startTime)}–{formatTime(block.endTime)}
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border p-3 text-sm text-secondary">
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-sm border border-border bg-surface" aria-hidden />
          Your Timetable
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-sm border border-success/40 bg-success-surface" aria-hidden />
          This Slot
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-sm bg-error" aria-hidden />
          Clashes
        </span>
      </div>
    </div>
  );
}
