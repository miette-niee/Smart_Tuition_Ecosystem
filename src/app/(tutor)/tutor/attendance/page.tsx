import Link from "next/link";
import { Calendar } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getMarkableSessions, getSessionRoster, getTutorId } from "@/services/queries/tutor";
import { assertOwnsOffering } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { SessionFiltersMenu } from "./SessionFiltersMenu";
import { AttendanceRosterCard } from "./AttendanceRosterCard";
import { DAY_NAMES, formatDate } from "@/lib/format";
import { minutesNowAtCenter, startOfToday } from "@/services/queries/common";

export default async function TutorAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{
    session?: string;
    standard?: string;
    subject?: string;
    status?: string;
    day?: string;
  }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const {
    session: selectedId,
    standard,
    subject,
    status,
    day,
  } = await searchParams;

  const allSessions = await getMarkableSessions(tutorId);

  const standardOptions = [
    ...new Map(
      allSessions.map((session) => [
        session.courseOffering.subject.gradeLevel.id,
        {
          value: session.courseOffering.subject.gradeLevel.id,
          label: session.courseOffering.subject.gradeLevel.label,
        },
      ]),
    ).values(),
  ];
  const subjectOptions = [
    ...new Map(
      allSessions.map((session) => [
        session.courseOffering.subject.name,
        { value: session.courseOffering.subject.name, label: session.courseOffering.subject.name },
      ]),
    ).values(),
  ];
  const dayOptions = [
    ...new Set(allSessions.map((session) => session.date.getUTCDay())),
  ]
    .sort((a, b) => a - b)
    .map((d) => ({ value: String(d), label: DAY_NAMES[d] }));
  const statusOptions = [
    { value: "marked", label: "Marked" },
    { value: "unmarked", label: "Unmarked" },
  ];

  const sessions = allSessions.filter((session) => {
    if (standard && session.courseOffering.subject.gradeLevel.id !== standard) return false;
    if (subject && session.courseOffering.subject.name !== subject) return false;
    if (day && String(session.date.getUTCDay()) !== day) return false;
    if (status === "marked" && session._count.attendance === 0) return false;
    if (status === "unmarked" && session._count.attendance > 0) return false;
    return true;
  });
  const activeId =
    selectedId ??
    sessions.find((session) => session.date <= startOfToday())?.id ??
    sessions[0]?.id;

  let roster = null;
  if (activeId) {
    const loaded = await getSessionRoster(activeId);
    if (loaded) {
      await assertOwnsOffering(user, loaded.session.courseOfferingId);
      roster = loaded;
    }
  }

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Pick a session, then mark the roster. Marking a session completes it."
      />

      {allSessions.length === 0 ? (
        <EmptyState
          title="No Sessions to Mark"
          description="Sessions become markable on the day they run."
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[20rem_1fr]">
          <Card className="lg:sticky lg:top-4">
            <CardHeader
              title="Sessions"
              description="Past sessions to mark, plus the coming week."
              action={
                <SessionFiltersMenu
                  filters={[
                    { key: "standard", label: "Standard", placeholder: "All Standards", options: standardOptions },
                    { key: "subject", label: "Subject", placeholder: "All Subjects", options: subjectOptions },
                    { key: "status", label: "Status", placeholder: "All Statuses", options: statusOptions },
                    { key: "day", label: "Day", placeholder: "All Days", options: dayOptions },
                  ]}
                />
              }
            />
            <CardBody className="p-2">
              {sessions.length === 0 ? (
                <FilteredEmptyState
                  filterKeys={["standard", "subject", "status", "day"]}
                  emptyTitle="No Sessions Match Those Filters"
                  emptyDescription="Clear a filter to see more sessions."
                />
              ) : (
              <ul className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto">
                {sessions.map((session) => {
                  const active = session.id === activeId;
                  return (
                    <li key={session.id}>
                      <Link
                        href={`/tutor/attendance?session=${session.id}`}
                        aria-current={active ? "true" : undefined}
                        className={`flex min-h-11 flex-col justify-center rounded-lg px-3 py-2 text-sm ${
                          active
                            ? "bg-surface font-medium text-primary"
                            : "text-primary hover:bg-surface"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            {session.courseOffering.subject.name}
                          </span>
                          {session._count.attendance > 0 ? (
                            <Badge tone="success">Marked</Badge>
                          ) : session.date <= startOfToday() ? (
                            <Badge tone="error">Unmarked</Badge>
                          ) : (
                            <Badge tone="warning">Upcoming</Badge>
                          )}
                        </span>
                        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-secondary">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {DAY_NAMES[session.date.getUTCDay()]}{" "}
                          {formatDate(session.date)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              )}
            </CardBody>
          </Card>

          {roster ? (
            (() => {
              const isToday = roster.session.date.getTime() === startOfToday().getTime();
              const nowMinutes = minutesNowAtCenter();
              const inSessionWindow =
                isToday &&
                nowMinutes >= roster.session.startTime &&
                nowMinutes <= roster.session.endTime;
              return (
                <AttendanceRosterCard
                  roster={roster}
                  isToday={isToday}
                  inSessionWindow={inSessionWindow}
                  codeStillLive={inSessionWindow}
                />
              );
            })()
          ) : (
            <EmptyState
              title="Select a Session"
              description="Choose one from the list to mark its roster."
            />
          )}
        </div>
      )}
    </>
  );
}
