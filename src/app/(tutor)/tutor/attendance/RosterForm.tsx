"use client";

import Link from "next/link";
import { useRef } from "react";
import { Calendar, Check, Hand, MessageCircleQuestion, Users } from "lucide-react";
import { AttendanceStatus } from "@prisma/client";
import { ActionForm } from "@/components/feature/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { markAttendance } from "@/services/actions/attendance";
import { attendanceStatusLabel, attendanceTone, formatDateMonth } from "@/lib/format";

const STATUSES: AttendanceStatus[] = [
  AttendanceStatus.PRESENT,
  AttendanceStatus.ABSENT,
  AttendanceStatus.LATE,
  AttendanceStatus.EXCUSED,
];

const CHECKED_CLASS: Record<AttendanceStatus, string> = {
  PRESENT: "has-[:checked]:border-success has-[:checked]:bg-success-surface has-[:checked]:font-medium has-[:checked]:text-success",
  ABSENT: "has-[:checked]:border-error has-[:checked]:bg-error-surface has-[:checked]:font-medium has-[:checked]:text-error",
  LATE: "has-[:checked]:border-warning has-[:checked]:bg-warning-surface has-[:checked]:font-medium has-[:checked]:text-warning",
  EXCUSED: "has-[:checked]:border-secondary has-[:checked]:bg-surface has-[:checked]:font-medium has-[:checked]:text-primary",
};

const HOVER_CLASS: Record<AttendanceStatus, string> = {
  PRESENT: "hover:border-success/40 hover:bg-success-surface hover:text-success",
  ABSENT: "hover:border-error/40 hover:bg-error-surface hover:text-error",
  LATE: "hover:border-warning/40 hover:bg-warning-surface hover:text-warning",
  EXCUSED: "hover:border-secondary/40 hover:bg-surface hover:text-primary",
};

export interface RosterEntry {
  studentId: string;
  name: string;
  status: AttendanceStatus | null;
  askedQuestion: boolean;
  answeredQuestion: boolean;
  lockedByMC: boolean;
  selfMarked: boolean;
  needsReview: boolean;
  isMakeup: boolean;
  makeupForDate: Date | null;
}

export function RosterForm({
  classSessionId,
  roster,
  subjectName,
  readOnly = false,
}: {
  classSessionId: string;
  roster: RosterEntry[];
  subjectName: string;
  readOnly?: boolean;
}) {
  const rosterRef = useRef<HTMLUListElement>(null);

  function markAll(status: AttendanceStatus) {
    const container = rosterRef.current;
    if (!container) return;
    for (const entry of roster) {
      if (entry.lockedByMC) continue;
      const input = container.querySelector<HTMLInputElement>(
        `input[name="status-${entry.studentId}"][value="${status}"]`,
      );
      if (input) {
        input.checked = true;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  }

  const rosterList = (
    <ul ref={rosterRef} className="flex flex-col gap-2">
      {roster.map((entry) => (
        <li
          key={entry.studentId}
          className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <Link
              href={`/tutor/students/${entry.studentId}?attSubject=${encodeURIComponent(subjectName)}&testSubject=${encodeURIComponent(subjectName)}&hwSubject=${encodeURIComponent(subjectName)}`}
              className="text-sm font-medium text-primary hover:underline"
            >
              {entry.name}
            </Link>
            {entry.lockedByMC && <Badge>Excused by MC</Badge>}
            {entry.selfMarked && <Badge tone="success">Self-marked</Badge>}
            {entry.needsReview && <Badge tone="error">Needs Review</Badge>}
            {entry.isMakeup && (
              <Badge>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 shrink-0" aria-hidden />
                  Replacing {entry.makeupForDate ? formatDateMonth(entry.makeupForDate) : "a missed class"}
                </span>
              </Badge>
            )}
          </div>

          {entry.lockedByMC ? (
            <Badge tone={attendanceTone.EXCUSED}>Leave</Badge>
          ) : readOnly ? (
            <Badge tone={entry.status ? attendanceTone[entry.status] : "error"}>
              {entry.status ? attendanceStatusLabel[entry.status] : "Unmarked"}
            </Badge>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="radiogroup"
                aria-label={`Attendance for ${entry.name}`}
                className="grid grid-cols-4 gap-1"
              >
                {STATUSES.map((status) => (
                  <label
                    key={status}
                    className={`flex min-h-9 cursor-pointer items-center justify-center rounded-lg border border-border px-3 text-xs text-secondary transition-colors ${HOVER_CLASS[status]} ${CHECKED_CLASS[status]}`}
                  >
                    <input
                      type="radio"
                      name={`status-${entry.studentId}`}
                      value={status}
                      defaultChecked={entry.status === status}
                      className="sr-only"
                    />
                    {attendanceStatusLabel[status]}
                  </label>
                ))}
              </div>

              <div className="flex gap-1">
                <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-2.5 text-xs text-secondary has-[:checked]:border-success has-[:checked]:bg-success-surface has-[:checked]:font-medium has-[:checked]:text-success">
                  <input
                    type="checkbox"
                    name={`asked-${entry.studentId}`}
                    defaultChecked={entry.askedQuestion}
                    className="sr-only"
                  />
                  <MessageCircleQuestion className="h-3.5 w-3.5" aria-hidden />
                  Asked
                </label>
                <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-2.5 text-xs text-secondary has-[:checked]:border-success has-[:checked]:bg-success-surface has-[:checked]:font-medium has-[:checked]:text-success">
                  <input
                    type="checkbox"
                    name={`answered-${entry.studentId}`}
                    defaultChecked={entry.answeredQuestion}
                    className="sr-only"
                  />
                  <Hand className="h-3.5 w-3.5" aria-hidden />
                  Answered
                </label>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  if (readOnly) {
    return <div className="flex flex-col gap-4">{rosterList}</div>;
  }

  return (
    <ActionForm
      action={markAttendance}
      submitLabel="Save Attendance"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save attendance"
      requireDirty
    >
      <input type="hidden" name="classSessionId" value={classSessionId} />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={Users}
          className="hover:border-success/40 hover:bg-success-surface hover:text-success"
          onClick={() => markAll(AttendanceStatus.PRESENT)}
        >
          Mark All Present
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={Users}
          className="hover:border-error/40 hover:bg-error-surface hover:text-error"
          onClick={() => markAll(AttendanceStatus.ABSENT)}
        >
          Mark All Absent
        </Button>
      </div>

      {rosterList}
    </ActionForm>
  );
}
