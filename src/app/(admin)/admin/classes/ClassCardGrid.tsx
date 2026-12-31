"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { ArrowRight, Clock, MapPin, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { percentTone } from "@/components/ui/Chart";
import { SubjectBackdrop, subjectTintStyle } from "@/components/feature/SubjectPattern";
import { DAY_NAMES, formatTimeRange, formatTime } from "@/lib/format";
import type { ClassCard } from "@/services/queries/classes";

const FILL_BAR: Record<string, string> = {
  neutral: "bg-action",
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
};

function fillTone(enrolled: number, capacity: number) {
  if (capacity === 0) return "neutral" as const;
  const percent = (enrolled / capacity) * 100;
  if (percent >= 100) return "warning" as const;
  if (percent >= 50) return "success" as const;
  return "error" as const;
}

export function ClassCardGrid({ cards }: { cards: ClassCard[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const day = searchParams.get("day") ?? "";
  const hour = searchParams.get("hour") ?? "";
  const level = searchParams.get("level") ?? "";
  const subject = searchParams.get("subject") ?? "";

  const levels = [...new Set(cards.map((card) => card.level))].sort();

  const inLevel = cards.filter((card) => level === "" || card.level === level);
  const subjects = [...new Set(inLevel.map((card) => card.subject))].sort();

  const inSubject = inLevel.filter(
    (card) => subject === "" || card.subject === subject,
  );
  const days = [...new Set(inSubject.map((card) => card.dayOfWeek))].sort();

  const inDay = inSubject.filter(
    (card) => day === "" || String(card.dayOfWeek) === day,
  );
  const hours = [
    ...new Set(inDay.map((card) => Math.floor(card.startTime / 60))),
  ].sort((a, b) => a - b);

  const filtered = inDay.filter(
    (card) => hour === "" || String(Math.floor(card.startTime / 60)) === hour,
  );

  function apply(changes: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const hasFilter =
    level !== "" || subject !== "" || day !== "" || hour !== "";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Select
            label="Standard"
            options={levels.map((value) => ({ value, label: value }))}
            placeholder="All Standards"
            value={level}
            onChange={(event) =>
              apply({
                level: event.target.value,
                subject: "",
                day: "",
                hour: "",
              })
            }
          />
        </div>
        <div className="w-40">
          <Select
            label="Subject"
            options={subjects.map((value) => ({ value, label: value }))}
            placeholder="All Subjects"
            value={subject}
            onChange={(event) =>
              apply({ subject: event.target.value, day: "", hour: "" })
            }
          />
        </div>
        <div className="w-40">
          <Select
            label="Day"
            options={days.map((value) => ({
              value: String(value),
              label: DAY_NAMES[value],
            }))}
            placeholder="All Days"
            value={day}
            onChange={(event) => apply({ day: event.target.value, hour: "" })}
          />
        </div>
        <div className="w-40">
          <Select
            label="Start Time"
            options={hours.map((value) => ({
              value: String(value),
              label: formatTime(value * 60),
            }))}
            placeholder="All Times"
            value={hour}
            onChange={(event) => apply({ hour: event.target.value })}
          />
        </div>
        {hasFilter && (
          <button
            type="button"
            onClick={() =>
              apply({ level: "", subject: "", day: "", hour: "" })
            }
            className="h-11 px-1 text-sm text-secondary hover:text-primary"
          >
            Clear filters
          </button>
        )}
        <span className="ml-auto self-center text-sm text-secondary">
          {filtered.length} class{filtered.length === 1 ? "" : "es"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Classes in That Slot"
          description="Clear the day or time filter to see the rest."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((card) => {
            const tone = fillTone(card.enrolled, card.capacity);
            const fill =
              card.capacity === 0
                ? 0
                : Math.min(
                    100,
                    Math.round((card.enrolled / card.capacity) * 100),
                  );

            return (
              <li key={card.id}>
                <Link
                  style={subjectTintStyle(card.subject)}
                  href={`/admin/classes/${card.id}`}
                  className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-bg transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  scroll={false}
                >
                  <SubjectBackdrop subjectName={card.subject} />
                  <span
                    className={cn("relative h-1 rounded-t-lg", FILL_BAR[tone])}
                    style={{ width: `${Math.max(fill, 6)}%` }}
                    aria-hidden
                  />

                  <div className="relative flex flex-1 flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-primary">
                          {card.subject}
                        </p>
                        <p className="mt-0.5 text-xs text-secondary">
                          {card.code} · {card.level}
                        </p>
                      </div>
                      <Badge tone={tone === "error" ? "error" : tone}>
                        {card.enrolled}/{card.capacity}
                      </Badge>
                    </div>

                    <dl className="flex flex-col gap-1 text-sm text-secondary">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span className="truncate">
                          {DAY_NAMES[card.dayOfWeek]}{" "}
                          {formatTimeRange(card.startTime, card.endTime)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{card.tutor}</span>
                      </div>
                      {card.room && (
                        <div className="flex items-center gap-2">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden
                          />
                          <span className="truncate">{card.room}</span>
                        </div>
                      )}
                    </dl>

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-secondary/40 pt-3">
                      <span className="text-xs text-secondary">
                        Attendance{" "}
                        <span
                          className={cn(
                            "font-medium",
                            card.attendanceRate === null
                              ? "text-secondary"
                              : {
                                  success: "text-success",
                                  warning: "text-warning",
                                  error: "text-error",
                                  neutral: "text-primary",
                                }[percentTone(card.attendanceRate)],
                          )}
                        >
                          {card.attendanceRate === null
                            ? "—"
                            : `${card.attendanceRate}%`}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                        View
                        <ArrowRight
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
