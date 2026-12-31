"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Clock, MapPin, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { DAY_NAMES, formatNumber, formatTimeRange } from "@/lib/format";
import type { OfferingSlot } from "@/services/queries/enrolment";

export function ClassTimes({
  slots,
  currentOffering,
  tutors,
  currentTutor,
}: {
  slots: OfferingSlot[];
  currentOffering: string;
  tutors: { id: string; name: string }[];
  currentTutor: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function href(changes: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  }

  const shown =
    currentTutor === ""
      ? slots
      : slots.filter((slot) => slot.tutorId === currentTutor);

  return (
    <div className="flex flex-col gap-4">
      {tutors.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-secondary">Tutor</span>
          <Link
            href={href({ tutor: "", offering: "" })}
            className={cn(
              "rounded-md border px-2.5 py-1 text-xs",
              currentTutor === ""
                ? "border-secondary bg-surface font-medium text-primary"
                : "border-border text-secondary hover:text-primary",
            )}
            scroll={false}
          >
            Anyone
          </Link>
          {tutors.map((tutor) => (
            <Link
              key={tutor.id}
              href={href({ tutor: tutor.id, offering: "" })}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs",
                currentTutor === tutor.id
                  ? "border-secondary bg-surface font-medium text-primary"
                  : "border-border text-secondary hover:text-primary",
              )}
              scroll={false}
            >
              {tutor.name}
            </Link>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <EmptyState
          title="No Class at This Time"
          description={
            currentTutor
              ? "That tutor does not teach this subject on any day. Clear the tutor filter to see the rest."
              : "This subject has no weekly slot yet. A tutor creates one from their own timetable."
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {shown.map((slot) => {
            const active = slot.id === currentOffering;
            const full = slot.seatsLeft === 0;

            return (
              <li key={slot.id}>
                <Link
                  href={href({ offering: active ? "" : slot.id })}
                  aria-pressed={active}
                  className={cn(
                    "flex h-full flex-col gap-2 rounded-lg border p-3 transition",
                    active
                      ? "border-secondary bg-surface"
                      : "border-border hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                  )}
                  scroll={false}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {DAY_NAMES[slot.dayOfWeek]}{" "}
                      {formatTimeRange(slot.startTime, slot.endTime)}
                    </p>
                    <Badge
                      tone={
                        full
                          ? "error"
                          : slot.seatsLeft <= 3
                            ? "warning"
                            : "success"
                      }
                    >
                      {formatNumber(slot.taken)}/{formatNumber(slot.capacity)}
                    </Badge>
                  </div>

                  <p className="flex items-center gap-2 text-xs text-secondary">
                    <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {slot.tutorName}
                  </p>
                  {slot.room && (
                    <p className="flex items-center gap-2 text-xs text-secondary">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {slot.room}
                    </p>
                  )}

                  <p
                    className={cn(
                      "mt-auto text-xs font-medium",
                      full ? "text-error" : "text-success",
                    )}
                  >
                    {full
                      ? "Full — no seats left"
                      : `${formatNumber(slot.seatsLeft)} seat${slot.seatsLeft === 1 ? "" : "s"} left`}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
