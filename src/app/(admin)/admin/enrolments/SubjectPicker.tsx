"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { ArrowRight, BookOpen } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { percentTone } from "@/components/ui/Chart";
import { SubjectBackdrop, subjectTintStyle } from "@/components/feature/SubjectPattern";
import { formatNumber } from "@/lib/format";
import type { SubjectCard } from "@/services/queries/enrolment";

const FILL_BAR = {
  neutral: "bg-action",
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
} as const;

export function SubjectPicker({
  levels,
  currentLevel,
  currentSubject,
  subjects,
}: {
  levels: { code: string; label: string; subjects: number }[];
  currentLevel: string;
  currentSubject: string;
  subjects: SubjectCard[];
}) {
  const router = useRouter();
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

  return (
    <div className="flex flex-col gap-4">
      <div className="max-w-xs">
        <Select
          label="Standard"
          value={currentLevel}
          options={levels.map((level) => ({
            value: level.code,
            label: `${level.label} (${level.subjects})`,
          }))}
          onChange={(event) => {
            router.push(
              href({ level: event.target.value, subject: "", offering: "" }),
              { scroll: false },
            );
          }}
        />
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          title="No Subjects at This Level"
          description="Add one from System Settings before enrolling anybody."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((subject) => {
            const active = subject.id === currentSubject;
            const tone = percentTone(subject.fill);

            return (
              <li key={subject.id}>
                <Link
                  style={subjectTintStyle(subject.name)}
                  href={href({
                    subject: active ? "" : subject.id,
                    offering: "",
                  })}
                  aria-pressed={active}
                  className={cn(
                    "group relative flex h-full flex-col overflow-hidden rounded-lg border bg-bg transition",
                    active
                      ? "border-secondary bg-surface"
                      : "border-border hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                  )}
                  scroll={false}
                >
                  <SubjectBackdrop subjectName={subject.name} />
                  <span
                    className={cn("relative h-1 rounded-t-lg", FILL_BAR[tone])}
                    style={{ width: `${Math.max(subject.fill ?? 0, 6)}%` }}
                    aria-hidden
                  />

                  <div className="relative flex flex-1 flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-primary">
                          {subject.name}
                        </p>
                        <p className="mt-0.5 text-xs text-secondary">
                          {subject.code}
                        </p>
                      </div>
                      <Badge tone={subject.classes === 0 ? "neutral" : tone}>
                        {formatNumber(subject.taken)}/
                        {formatNumber(subject.seats)}
                      </Badge>
                    </div>

                    <p className="flex items-center gap-2 text-sm text-secondary">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {subject.classes === 0
                        ? "No class running yet"
                        : `${formatNumber(subject.classes)} class${subject.classes === 1 ? "" : "es"} a week`}
                    </p>

                    <span className="mt-auto inline-flex items-center gap-1 border-t border-secondary/40 pt-3 text-sm font-medium text-primary">
                      {active ? "Hide class times" : "See class times"}
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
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
