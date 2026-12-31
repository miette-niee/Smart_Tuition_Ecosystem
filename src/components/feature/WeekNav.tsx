import Link from "next/link";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { formatDate, formatDateMonth } from "@/lib/format";
import { addDays, startOfToday, startOfWeek } from "@/services/queries/common";
import { cn } from "@/lib/cn";

export function WeekNav({
  basePath,
  weekOffset,
}: {
  basePath: string;
  weekOffset: number;
}) {
  const from = startOfWeek(weekOffset);
  const to = addDays(from, 6);
  const isThisWeek = weekOffset === 0;

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border px-3 py-2",
        isThisWeek ? "border-success/40 bg-success-surface" : "border-border bg-surface",
      )}
    >
      <Link
        href={`${basePath}?week=${weekOffset - 1}`}
        aria-label="Previous week"
        scroll={false}
        className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:text-primary"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </Link>

      <div className="text-center">
        <p className="flex items-center justify-center gap-1 text-sm font-medium text-primary">
          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {formatDate(from)} – {formatDate(to)}
        </p>
        {isThisWeek ? (
          <p className="text-xs text-secondary">
            Today: {formatDateMonth(startOfToday())}
          </p>
        ) : (
          <Link href={basePath} scroll={false} className="text-xs text-secondary underline">
            Back to this week
          </Link>
        )}
      </div>

      <Link
        href={`${basePath}?week=${weekOffset + 1}`}
        aria-label="Next week"
        scroll={false}
        className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:text-primary"
      >
        <ChevronRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}
