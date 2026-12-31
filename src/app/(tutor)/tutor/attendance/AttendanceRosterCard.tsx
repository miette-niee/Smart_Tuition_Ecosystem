"use client";

import { useState } from "react";
import { Calendar, Clock, Pencil, X } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { GenerateCodeButton } from "./GenerateCodeButton";
import { RosterForm } from "./RosterForm";
import { formatDate, formatTimeRange } from "@/lib/format";
import type { getSessionRoster } from "@/services/queries/tutor";

export function AttendanceRosterCard({
  roster,
  isToday,
  inSessionWindow,
  codeStillLive,
}: {
  roster: NonNullable<Awaited<ReturnType<typeof getSessionRoster>>>;
  isToday: boolean;
  inSessionWindow: boolean;
  codeStillLive: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [lastSessionId, setLastSessionId] = useState(roster.session.id);

  if (roster.session.id !== lastSessionId) {
    setLastSessionId(roster.session.id);
    setEditing(false);
  }

  const marked = roster.roster.filter((entry) => entry.current).length;

  return (
    <Card>
      <CardHeader
        title={roster.session.courseOffering.subject.name}
        description={
          <>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {formatDate(roster.session.date)}
            </span>{" "}
            ·{" "}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {formatTimeRange(roster.session.startTime, roster.session.endTime)}
            </span>
            {roster.roster.length > 0 &&
              ` · ${marked}/${roster.roster.length} marked (${marked} marked, ${roster.roster.length - marked} not marked)`}
          </>
        }
        action={
          isToday && roster.roster.length > 0 ? (
            <GenerateCodeButton
              classSessionId={roster.session.id}
              code={codeStillLive ? roster.session.attendanceCode : null}
            />
          ) : !inSessionWindow && roster.roster.length > 0 ? (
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
          <RosterForm
            classSessionId={roster.session.id}
            subjectName={roster.session.courseOffering.subject.name}
            readOnly={!inSessionWindow && !editing}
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
        )}
      </CardBody>
    </Card>
  );
}
