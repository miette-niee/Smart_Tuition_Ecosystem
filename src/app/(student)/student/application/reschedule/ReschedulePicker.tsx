"use client";

import { useState } from "react";
import Link from "next/link";
import { Calendar, Clock, DoorOpen, GraduationCap, Search } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { DAY_NAMES, formatDate, formatTimeRange } from "@/lib/format";
import type { getMissedSessionsForStudent, getUpcomingSessionsForStudent } from "@/services/queries/student";
import { FilterBar } from "@/components/ui/FilterBar";
import { toDateKey } from "@/lib/dateTime";

type UpcomingSession = Awaited<ReturnType<typeof getUpcomingSessionsForStudent>>[number];
type MissedSession = Awaited<ReturnType<typeof getMissedSessionsForStudent>>[number];

export function ReschedulePicker({
  upcoming,
  missed,
  focusDate,
}: {
  upcoming: UpcomingSession[];
  missed: MissedSession[];
  focusDate?: string;
}) {
  const [term, setTerm] = useState("");
  const [subject, setSubject] = useState("");
  const [dateFilter, setDateFilter] = useState(focusDate ?? "");

  const onDate = (session: UpcomingSession | MissedSession) =>
    !dateFilter || toDateKey(session.date) === dateFilter;

  const missedShown = missed.filter(onDate);

  const subjectOptions = [
    ...new Map(
      upcoming.map((session) => [
        session.courseOffering.subject.name,
        { value: session.courseOffering.subject.name, label: session.courseOffering.subject.name },
      ]),
    ).values(),
  ];

  const filtered = upcoming.filter((session) => {
    const name = session.courseOffering.subject.name;
    return (
      onDate(session) &&
      (!subject || name === subject) &&
      (!term || name.toLowerCase().includes(term.trim().toLowerCase()))
    );
  });

  return (
    <>
      {dateFilter && (
        <Card>
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-secondary">
              Showing only classes on{" "}
              <span className="font-medium text-primary">
                {formatDate(new Date(`${dateFilter}T00:00:00.000Z`))}
              </span>
              .
            </p>
            <Button variant="secondary" size="sm" onClick={() => setDateFilter("")}>
              Show all dates
            </Button>
          </CardBody>
        </Card>
      )}

      {missedShown.length > 0 && (
        <Card>
          <CardHeader
            title="Missed Class"
            description="Already over with nothing marked on your record — reschedule to make it up."
          />
          <CardBody>
            <ul className="flex flex-col gap-2">
              {missedShown.map((session) => (
                <SessionRow key={session.id} session={session} />
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="Your Upcoming Classes" description="Pick the session that needs to move." />
        <FilterBar>
          <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-64">
            <span className="invisible text-sm font-medium">Search</span>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
                aria-hidden
              />
              <input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Search"
                aria-label="Search classes"
                className="h-11 w-full min-w-0 rounded-lg border border-border bg-field pr-3 pl-9 text-sm text-primary placeholder:text-secondary"
              />
            </div>
          </div>
          <Select
            label="Subject"
            placeholder="All"
            options={subjectOptions}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            className="w-40"
          />
        </FilterBar>
        <CardBody className="pt-0">
          {filtered.length === 0 ? (
            <EmptyState
              title="Nothing Matches Those Filters"
              description="Try a different search term, or clear the filters."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setTerm("");
                    setSubject("");
                    setDateFilter("");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((session) => (
                <SessionRow key={session.id} session={session} />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  );
}

function SessionRow({ session }: { session: UpcomingSession | MissedSession }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-primary">
            {session.courseOffering.subject.name}
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
            <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            {session.courseOffering.subject.gradeLevel.label}
          </span>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
          <MetaItem icon={Calendar}>
            {DAY_NAMES[session.date.getUTCDay()]} {formatDate(session.date)}
          </MetaItem>
          <MetaItem icon={Clock}>
            {formatTimeRange(session.startTime, session.endTime)}
          </MetaItem>
          {(session.room?.name ?? session.courseOffering.room?.name) && (
            <MetaItem icon={DoorOpen}>
              {session.room?.name ?? session.courseOffering.room?.name}
            </MetaItem>
          )}
        </p>
      </div>
      <Link href={`/student/timetable/reschedule/${session.id}`}>
        <Button variant="secondary" size="sm">
          Request Reschedule
        </Button>
      </Link>
    </li>
  );
}
