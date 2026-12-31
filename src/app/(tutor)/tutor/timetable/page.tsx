import Link from "next/link";
import { Building2, Calendar, Clock, GraduationCap, Users } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorOfferings, getTutorWeekSessions } from "@/services/queries/tutor";
import { listHolidays } from "@/services/queries/admin";
import { getTutorCoverContext } from "@/services/queries/cover";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { WeekNav } from "@/components/feature/WeekNav";
import { ViewToggle } from "@/components/feature/ViewToggle";
import {
  CalendarPanel,
  resolveCalendarAnchor,
  resolveCalendarMode,
} from "@/components/feature/CalendarPanel";
import { SectionFilters } from "@/components/feature/SectionFilters";
import { SearchBox } from "@/components/feature/SearchBox";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { RecurringClassRow } from "./RecurringClassRow";
import { RescheduleConfirm } from "./RescheduleConfirm";
import { DAY_NAMES, formatDate, formatTimeRange, humanise, sessionTone } from "@/lib/format";
import { startOfToday } from "@/services/queries/common";
import { FilterBar } from "@/components/ui/FilterBar";
import { toDateKey } from "@/lib/dateTime";

export default async function TutorTimetablePage({
  searchParams,
}: {
  searchParams: Promise<{
    week?: string;
    rcStandard?: string;
    rcSubject?: string;
    rcDay?: string;
    rcQuery?: string;
    ssStandard?: string;
    ssSubject?: string;
    ssDay?: string;
    ssQuery?: string;
    view?: string;
    mode?: string;
    date?: string;
  }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const {
    week,
    view,
    mode,
    date,
    rcStandard,
    rcSubject,
    rcDay,
    rcQuery,
    ssStandard,
    ssSubject,
    ssDay,
    ssQuery,
  } = await searchParams;

  if (view === "calendar") {
    return (
      <>
        <PageHeader
          title="Timetable"
          description="Your sessions, deadlines, holidays and centre closures."
          action={<ViewToggle view="calendar" />}
        />
        <CalendarPanel
          mode={resolveCalendarMode(mode)}
          anchor={resolveCalendarAnchor(date)}
        />
      </>
    );
  }

  const tutorId = await getTutorId(user.id);
  const weekOffset = Number(week ?? 0) || 0;

  const [offerings, sessions, cover, holidays] = await Promise.all([
    getTutorOfferings(tutorId),
    getTutorWeekSessions(tutorId, weekOffset),
    getTutorCoverContext(tutorId),
    listHolidays(),
  ]);

  const today = startOfToday();
  const holidayByDate = new Map(
    holidays.map((holiday) => [toDateKey(holiday.date), holiday]),
  );

  const standardOptions = [
    ...new Map(
      offerings.map((offering) => [
        offering.subject.gradeLevel.id,
        { value: offering.subject.gradeLevel.id, label: offering.subject.gradeLevel.label },
      ]),
    ).values(),
  ].sort((a, b) => a.label.localeCompare(b.label));
  const subjectOptionsForFilter = [
    ...new Map(
      offerings.map((offering) => [
        offering.subject.name,
        { value: offering.subject.name, label: offering.subject.name },
      ]),
    ).values(),
  ].sort((a, b) => a.label.localeCompare(b.label));
  const dayOptionsForFilter = [
    ...new Set(offerings.map((offering) => offering.dayOfWeek)),
  ]
    .sort((a, b) => a - b)
    .map((day) => ({ value: String(day), label: DAY_NAMES[day] }));
  const hasFilterOptions =
    standardOptions.length + subjectOptionsForFilter.length + dayOptionsForFilter.length > 0;

  const matches = (name: string, query?: string) =>
    !query || name.toLowerCase().includes(query.trim().toLowerCase());

  const filteredOfferings = offerings.filter(
    (offering) =>
      (!rcStandard || offering.subject.gradeLevel.id === rcStandard) &&
      (!rcSubject || offering.subject.name === rcSubject) &&
      (!rcDay || String(offering.dayOfWeek) === rcDay) &&
      matches(offering.subject.name, rcQuery),
  );

  const filteredSessions = sessions.filter(
    (session) =>
      (!ssStandard || session.courseOffering.subject.gradeLevel.id === ssStandard) &&
      (!ssSubject || session.courseOffering.subject.name === ssSubject) &&
      (!ssDay || String(session.date.getUTCDay()) === ssDay) &&
      matches(session.courseOffering.subject.name, ssQuery),
  );

  return (
    <>
      <PageHeader
        title="Timetable"
        description="Your recurring weekly classes, and the dated sessions they generate."
        action={<ViewToggle view="list" />}
      />

      <Card>
        <CardHeader
          title="Recurring Classes"
          description="Creating or editing a slot is blocked if it clashes with another of your classes."
        />
        <FilterBar>
          <SearchBox paramKey="rcQuery" />
          {hasFilterOptions && (
            <SectionFilters
              filters={[
                {
                  key: "rcStandard",
                  label: "Standard",
                  placeholder: "All Standards",
                  options: standardOptions,
                },
                {
                  key: "rcSubject",
                  label: "Subject",
                  placeholder: "All Subjects",
                  options: subjectOptionsForFilter,
                },
                {
                  key: "rcDay",
                  label: "Day",
                  placeholder: "All Days",
                  options: dayOptionsForFilter,
                },
              ]}
            />
          )}
        </FilterBar>
        <CardBody className="pt-0">
          {offerings.length === 0 ? (
            <EmptyState
              title="No Classes Yet"
              description="Create a weekly slot and sessions will be generated from it."
            />
          ) : filteredOfferings.length === 0 ? (
            <FilteredEmptyState
              filterKeys={["rcQuery", "rcStandard", "rcSubject", "rcDay"]}
              emptyTitle="No Classes Match Those Filters"
              emptyDescription="Clear a filter to see more of your timetable."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {filteredOfferings.map((offering) => (
                <RecurringClassRow key={offering.id} offering={offering} />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      {cover.covering.length > 0 && (
        <Card>
          <CardHeader
            title="Classes You Are Covering"
            description="Assigned by the admin while another tutor is on leave."
          />
          <CardBody>
            <ul className="flex flex-col gap-3">
              {cover.covering.map((slot) => (
                <li
                  key={slot.id}
                  className="rounded-lg border border-border p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-primary">
                      {slot.subject}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                      <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                      {slot.gradeLevel}
                    </span>
                    <Badge tone="warning">Standing in for {slot.forTutor}</Badge>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                    <MetaItem icon={Calendar}>
                      {DAY_NAMES[slot.date.getUTCDay()]} {formatDate(slot.date)}
                    </MetaItem>
                    <MetaItem icon={Clock}>
                      {formatTimeRange(slot.startTime, slot.endTime)}
                    </MetaItem>
                    {slot.room && <MetaItem icon={Building2}>{slot.room}</MetaItem>}
                  </p>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <WeekNav basePath="/tutor/timetable" weekOffset={weekOffset} />

      <Card>
        <CardHeader title="Sessions This Week" />
        <FilterBar>
          <SearchBox paramKey="ssQuery" />
          {hasFilterOptions && (
            <SectionFilters
              filters={[
                {
                  key: "ssStandard",
                  label: "Standard",
                  placeholder: "All Standards",
                  options: standardOptions,
                },
                {
                  key: "ssSubject",
                  label: "Subject",
                  placeholder: "All Subjects",
                  options: subjectOptionsForFilter,
                },
                {
                  key: "ssDay",
                  label: "Day",
                  placeholder: "All Days",
                  options: dayOptionsForFilter,
                },
              ]}
            />
          )}
        </FilterBar>
        <CardBody className="pt-0">
          {sessions.length === 0 ? (
            <EmptyState
              title="No Sessions This Week"
              description="Generate sessions from the admin timetable tools, or check another week."
            />
          ) : filteredSessions.length === 0 ? (
            <FilteredEmptyState
              filterKeys={["ssQuery", "ssStandard", "ssSubject", "ssDay"]}
              emptyTitle="No Sessions Match Those Filters"
              emptyDescription="Clear a filter to see more of this week."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {filteredSessions.map((session) => {
                const away = cover.awayBySession.get(session.id);
                const iso = toDateKey(session.date);
                const holiday = holidayByDate.get(iso);
                const isPublicHoliday = holiday?.type === "PUBLIC_HOLIDAY";
                const isClosureCancelled =
                  session.status === "CANCELLED" &&
                  Boolean(session.cancellationReason?.startsWith("Center closed:"));
                const needsReplacement =
                  isClosureCancelled &&
                  !session.replacedBy &&
                  session.replacementClassDetailOriginalSessions.length === 0;
                const isPast = session.date < today;
                const isOpen = session.status === "SCHEDULED" && !away;
                const isPH = isOpen && isPublicHoliday;
                const isMissed =
                  isOpen && !isPublicHoliday && isPast && session._count.attendance === 0;
                const isUpcoming = isOpen && !isPublicHoliday && !isPast;
                const enrolled = session.courseOffering._count.enrolments;

                return (
                  <li
                    key={session.id}
                    className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 ${
                      away ? "bg-surface" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-sm font-medium ${
                            away ? "text-secondary line-through" : "text-primary"
                          }`}
                        >
                          {session.courseOffering.subject.name}
                        </p>
                        {session.status !== "SCHEDULED" && (
                          <Badge tone={sessionTone[session.status]}>
                            {humanise(session.status)}
                          </Badge>
                        )}
                        {isPH && <Badge tone="warning">PH</Badge>}
                        {needsReplacement && <Badge tone="error">Needs Replacement</Badge>}
                        {isMissed && <Badge tone="error">Missed</Badge>}
                        {isUpcoming && <Badge tone="warning">Upcoming</Badge>}
                        {session.replacementForSessionId && <Badge>Replacement</Badge>}
                        {away && (
                          <Badge tone={away.coverName ? "success" : "error"}>
                            {away.coverName
                              ? `Covered by ${away.coverName}`
                              : "Needs cover"}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                        <MetaItem icon={Calendar}>
                          {DAY_NAMES[session.date.getUTCDay()]} {formatDate(session.date)}
                        </MetaItem>
                        <MetaItem icon={Clock}>
                          {formatTimeRange(session.startTime, session.endTime)}
                        </MetaItem>
                        {(session.room?.name ?? session.courseOffering.room?.name) && (
                          <MetaItem icon={Building2}>
                            {session.room?.name ?? session.courseOffering.room?.name}
                          </MetaItem>
                        )}
                        <MetaItem icon={Users}>
                          {away
                            ? `you are on ${away.leaveLabel.toLowerCase()}`
                            : isPublicHoliday
                              ? "center closed for the holiday"
                              : isClosureCancelled
                                ? (session.cancellationReason ?? "center closed")
                                : `${session._count.attendance}/${enrolled} marked`}
                        </MetaItem>
                      </p>
                    </div>

                    {(isMissed || needsReplacement) && (
                      <Link href={`/tutor/replacements?session=${session.id}`}>
                        <Button variant="secondary" size="sm">
                          {needsReplacement ? "Propose Replacement" : "Schedule Replacement"}
                        </Button>
                      </Link>
                    )}

                    {isUpcoming && session.date >= today && (
                      <RescheduleConfirm sessionId={session.id} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  );
}
