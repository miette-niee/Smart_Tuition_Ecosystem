import type { AttendanceStatus } from "@prisma/client";
import { attendanceStatusLabel, formatDateShort } from "@/lib/format";
import { InsightSection } from "@/components/feature/dashboard/InsightSection";
import { cn } from "@/lib/cn";

const DOT: Record<AttendanceStatus, string> = {
  PRESENT: "bg-success",
  LATE: "bg-warning",
  ABSENT: "bg-error",
  EXCUSED: "bg-border",
};

export function AttendanceStrip({
  sessions,
}: {
  sessions: { status: AttendanceStatus; date: Date; subject: string }[];
}) {
  if (sessions.length === 0) return null;

  return (
    <InsightSection title={`Last ${sessions.length} marked sessions, oldest first`}>
      <ul className="flex flex-wrap gap-1.5">
        {sessions.map((session, index) => {
          const description = `${formatDateShort(session.date)} · ${session.subject} · ${attendanceStatusLabel[session.status]}`;
          return (
            <li
              key={`${session.date.toISOString()}-${index}`}
              title={description}
              aria-label={description}
              className={cn("h-3 w-6 rounded-sm", DOT[session.status])}
            />
          );
        })}
      </ul>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary">
        {(Object.keys(DOT) as AttendanceStatus[]).map((status) => (
          <li key={status} className="inline-flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-sm", DOT[status])} aria-hidden />
            {attendanceStatusLabel[status]}
          </li>
        ))}
      </ul>
    </InsightSection>
  );
}
