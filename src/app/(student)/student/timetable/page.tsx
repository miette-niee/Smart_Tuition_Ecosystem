import Link from "next/link";
import { Calendar, Clock, DoorOpen, User } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getStudentId, getWeekSessions } from "@/services/queries/student";
import { listHolidays } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { WeekNav } from "@/components/feature/WeekNav";
import { ViewToggle } from "@/components/feature/ViewToggle";
import {
  CalendarPanel,
  resolveCalendarAnchor,
  resolveCalendarMode,
} from "@/components/feature/CalendarPanel";
import { RequestRescheduleButton } from "./RequestRescheduleButton";
import { DAY_NAMES, formatDate, formatTimeRange } from "@/lib/format";
import { addDays, minutesNowAtCenter, startOfToday, startOfWeek } from "@/services/queries/common";
import { toDateKey } from "@/lib/dateTime";

type WeekSession = Awaited<ReturnType<typeof getWeekSessions>>[number];

function attendanceLabel(
  session: WeekSession,
): { text: string; tone: BadgeTone } | null {
  if (session.status === "CANCELLED") return { text: "Cancelled", tone: "error" };
  const mark = session.attendance[0]?.status;
  if (mark === "PRESENT" || mark === "LATE") return { text: "Attended", tone: "success" };
  if (mark === "ABSENT") return { text: "Unattended", tone: "error" };
  if (mark === "EXCUSED") return { text: "Leave", tone: "warning" };
  return null;
}

export default async function StudentTimetablePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; view?: string; mode?: string; date?: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const { week, view, mode, date } = await searchParams;

  if (view === "calendar") {
    return (
      <>
        <PageHeader
          title="Timetable"
          description="Your classes, deadlines, holidays and centre closures."
          action={<ViewToggle view="calendar" />}
        />
        <CalendarPanel
          mode={resolveCalendarMode(mode)}
          anchor={resolveCalendarAnchor(date)}
        />
      </>
    );
  }

  const studentId = await getStudentId(user.id);
  const weekOffset = Number(week ?? 0) || 0;

  const [sessions, holidays] = await Promise.all([
    getWeekSessions(studentId, weekOffset),
    listHolidays(),
  ]);
  const weekStart = startOfWeek(weekOffset);
  const today = startOfToday();
  const nowMinutes = minutesNowAtCenter();
  const holidayByDate = new Map(
    holidays.map((holiday) => [toDateKey(holiday.date), holiday]),
  );

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    return {
      date,
      label: DAY_NAMES[index],
      isToday: date.getTime() === today.getTime(),
      sessions: sessions.filter(
        (session) => session.date.getTime() === date.getTime(),
      ),
    };
  }).filter((day) => day.sessions.length > 0 || day.isToday);

  return (
    <>
      <PageHeader
        title="Timetable"
        description="Your enrolled classes for the week."
        action={<ViewToggle view="list" />}
      />

      <WeekNav basePath="/student/timetable" weekOffset={weekOffset} />

      {days.length === 0 ? (
        <EmptyState
          title="No Classes This Week"
          description="Enrol in a class to see it here."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {days.map((day) => (
            <Card key={day.date.toISOString()}>
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
                <p className="text-sm font-medium text-primary">
                  {day.label}
                  <span className="ml-2 inline-flex items-center gap-1 font-normal text-secondary">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatDate(day.date)}
                  </span>
                </p>
                {day.isToday && <Badge tone="success">Today</Badge>}
              </div>
              <CardBody>
                {day.sessions.length === 0 ? (
                  <p className="text-sm text-secondary">No classes.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {day.sessions.map((session) => {
                      const statusLabel = attendanceLabel(session);
                      const holiday = holidayByDate.get(toDateKey(session.date));
                      const isPublicHoliday = holiday?.type === "PUBLIC_HOLIDAY" && session.status === "SCHEDULED";
                      const isClosureCancelled =
                        session.status === "CANCELLED" &&
                        Boolean(session.cancellationReason?.startsWith("Center closed:"));
                      return (
                      <li
                        key={session.id}
                        className="relative flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                      >
                        <Link
                          href={`/student/classes/${session.courseOfferingId}`}
                          className="absolute inset-0 rounded-lg"
                          aria-label={`${session.courseOffering.subject.name} class page`}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-primary">
                              {session.courseOffering.subject.name}
                            </p>
                            {statusLabel && (
                              <Badge tone={statusLabel.tone}>
                                {statusLabel.text}
                              </Badge>
                            )}
                            {isPublicHoliday && <Badge tone="warning">Public Holiday</Badge>}
                            {session.replacementForSessionId && (
                              <Badge>Replacement</Badge>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                            {isClosureCancelled ? (
                              <MetaItem icon={Calendar}>{session.cancellationReason}</MetaItem>
                            ) : (
                              <>
                                <MetaItem icon={Clock}>
                                  {formatTimeRange(session.startTime, session.endTime)}
                                </MetaItem>
                                <MetaItem icon={User}>
                                  {session.courseOffering.tutor.user.name}
                                </MetaItem>
                                {(session.room?.name ?? session.courseOffering.room?.name) && (
                                  <MetaItem icon={DoorOpen}>
                                    {session.room?.name ?? session.courseOffering.room?.name}
                                  </MetaItem>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {session.status === "SCHEDULED" &&
                          (session.date > today ||
                            (session.date.getTime() === today.getTime() &&
                              nowMinutes < session.startTime)) && (
                            <span className="relative z-10">
                              <RequestRescheduleButton sessionId={session.id} />
                            </span>
                          )}
                      </li>
                      );
                    })}
                  </ul>
                )}
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
