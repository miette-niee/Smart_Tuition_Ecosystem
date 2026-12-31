"use client";

import Link from "next/link";
import { useState } from "react";
import { Calendar, Clock, Pencil, X } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatTimeRange } from "@/lib/format";
import { minutesNowAtCenter, startOfToday } from "@/lib/dateTime";
import { GenerateCodeButton } from "@/app/(tutor)/tutor/attendance/GenerateCodeButton";
import { RosterForm } from "@/app/(tutor)/tutor/attendance/RosterForm";
import type { getClassSessionsForTutor, getSessionRoster } from "@/services/queries/tutor";

export function TutorClassAttendance({
  courseOfferingId,
  sessions,
  activeId,
  roster,
}: {
  courseOfferingId: string;
  sessions: NonNullable<Awaited<ReturnType<typeof getClassSessionsForTutor>>>;
  activeId?: string;
  roster: Awaited<ReturnType<typeof getSessionRoster>>;
}) {
  const [editing, setEditing] = useState(false);
  const [lastSessionId, setLastSessionId] = useState(roster?.session.id);

  if (roster?.session.id !== lastSessionId) {
    setLastSessionId(roster?.session.id);
    setEditing(false);
  }

  if (sessions.length === 0) {
    return (
      <Card>
        <CardHeader
          title="Attendance"
          description="Every session this class has had. Open one to mark it."
        />
        <CardBody>
          <EmptyState
            title="No Sessions Yet"
            description="Sessions become markable on the day they run."
          />
        </CardBody>
      </Card>
    );
  }

  const today = startOfToday();
  const isToday = roster && roster.session.date.getTime() === today.getTime();
  const nowMinutes = minutesNowAtCenter();
  const inSessionWindow =
    isToday &&
    roster &&
    nowMinutes >= roster.session.startTime &&
    nowMinutes <= roster.session.endTime;
  const codeStillLive = inSessionWindow;
  const isFuture = !!roster && roster.session.date.getTime() > today.getTime();

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[18rem_1fr]">
      <Card className="lg:sticky lg:top-4">
        <CardHeader title="Sessions" description="Newest first." />
        <CardBody className="p-2">
          <ul className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto">
            {sessions.map((session) => {
              const active = session.id === activeId;
              return (
                <li key={session.id}>
                  <Link
                    href={`/tutor/classes/${courseOfferingId}?tab=attendance&session=${session.id}`}
                    aria-current={active ? "true" : undefined}
                    scroll={false}
                    className={`flex min-h-11 flex-col justify-center rounded-lg px-3 py-2 text-sm ${
                      active ? "bg-surface font-medium text-primary" : "text-primary hover:bg-surface"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {formatDate(session.date)}
                      </span>
                      {session._count.attendance > 0 ? (
                        <Badge tone="success">Marked</Badge>
                      ) : session.date <= today ? (
                        <Badge tone="error">Unmarked</Badge>
                      ) : (
                        <Badge tone="warning">Upcoming</Badge>
                      )}
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-secondary">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatTimeRange(session.startTime, session.endTime)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>

      {roster ? (
        <Card>
          <CardHeader
            title={
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 shrink-0" aria-hidden />
                {formatDate(roster.session.date)}
              </span>
            }
            description={
              <>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {formatTimeRange(roster.session.startTime, roster.session.endTime)}
                </span>
                {roster.roster.length > 0 &&
                  (() => {
                    const marked = roster.roster.filter((entry) => entry.current).length;
                    return ` · ${marked}/${roster.roster.length} marked`;
                  })()}
              </>
            }
            action={
              isToday && roster.roster.length > 0 ? (
                <GenerateCodeButton
                  classSessionId={roster.session.id}
                  code={codeStillLive ? roster.session.attendanceCode : null}
                />
              ) : !inSessionWindow && !isFuture && roster.roster.length > 0 ? (
                <Button
                  variant={editing ? "secondary" : "primary"}
                  size="sm"
                  icon={editing ? X : Pencil}
                  onClick={() => setEditing((v) => !v)}
                >
                  {editing ? "Cancel Editing" : "Edit"}
                </Button>
              ) : undefined
            }
          />
          <CardBody>
            {roster.roster.length === 0 ? (
              <EmptyState
                title="Nobody Enrolled"
                description="Students enrolled in this class will appear here."
              />
            ) : (
              <>
                {isFuture && (
                  <p className="mb-3 flex flex-wrap items-center gap-1 text-xs text-secondary">
                    Attendance opens on the session&apos;s own day —
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatDate(roster.session.date)},
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatTimeRange(roster.session.startTime, roster.session.endTime)}.
                  </p>
                )}
                <RosterForm
                  classSessionId={roster.session.id}
                  subjectName={roster.session.courseOffering.subject.name}
                  readOnly={isFuture || (!inSessionWindow && !editing)}
                  roster={roster.roster.map((entry) => ({
                    studentId: entry.studentId,
                    name: entry.name,
                    status: entry.current?.status ?? null,
                    askedQuestion: entry.current?.askedQuestion ?? false,
                    answeredQuestion: entry.current?.answeredQuestion ?? false,
                    lockedByMC: entry.current?.note === "Auto-excused by approved MC.",
                    selfMarked: entry.current?.note === "Self-marked by code.",
                    needsReview:
                      entry.current?.note ===
                      "Auto-marked absent — no attendance recorded before class ended.",
                    isMakeup: entry.isMakeup,
                    makeupForDate: entry.makeupForDate,
                  }))}
                />
              </>
            )}
          </CardBody>
        </Card>
      ) : (
        <EmptyState
          title="Select a Session"
          description="Choose one from the list to mark its roster."
        />
      )}
    </div>
  );
}
