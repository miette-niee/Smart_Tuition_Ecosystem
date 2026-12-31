"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardBody } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { SegmentedToggle } from "@/components/ui/SegmentedToggle";
import type { Role } from "@prisma/client";
import { cn } from "@/lib/cn";
import { addDays, toDateKey } from "@/lib/dateTime";
import { DAY_HEADS, MONTH_NAMES, isSameMonth, monthCells } from "@/lib/monthGrid";
import { calendarActionHref, calendarDayActions } from "@/components/feature/calendarActions";
import { formatDate, formatDateLong, formatTime, formatTimeRange } from "@/lib/format";
import type { CalendarEvent, CalendarEventKind } from "@/services/queries/calendar";
import { KIND_BAR, KIND_DOT, KIND_LABEL, KIND_PLURAL } from "@/components/feature/calendarKinds";
import { EventPeekProvider, EventTrigger } from "@/components/feature/CalendarEventPeek";

export type CalendarMode = "month" | "week" | "agenda";

const MODE_OPTIONS: { value: CalendarMode; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "agenda", label: "Agenda" },
];

const MONTH_PREVIEW = 4;

const HOUR_START = 8;
const HOUR_END = 22;
const HOUR_HEIGHT = 48;

function EventChip({ event }: { event: CalendarEvent }) {
  return (
    <EventTrigger
      event={event}
      className={cn(
        "pointer-events-auto truncate rounded-r border-l-[3px] px-1.5 py-1 text-xs leading-tight text-primary hover:brightness-125",
        KIND_BAR[event.kind],
        event.cancelled && "text-secondary line-through opacity-70",
      )}
    >
      {event.startMinute !== undefined && (
        <span className="mr-1 font-medium">{formatTime(event.startMinute)}</span>
      )}
      {event.title}
    </EventTrigger>
  );
}

function splitByTime(events: CalendarEvent[]) {
  return {
    allDay: events.filter((event) => event.startMinute === undefined),
    timed: events.filter((event) => event.startMinute !== undefined),
  };
}

function dayTint(events: CalendarEvent[]): string | undefined {
  if (events.some((event) => event.kind === "CLOSURE")) return "bg-error-surface/60";
  if (events.some((event) => event.kind === "HOLIDAY")) return "bg-success-surface/60";
  return undefined;
}

function MonthGrid({
  anchor,
  eventsByDate,
  todayKey,
  onSelectDay,
}: {
  anchor: Date;
  eventsByDate: Map<string, CalendarEvent[]>;
  todayKey: string;
  onSelectDay: (key: string) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <div className="flex min-w-[44rem] flex-col md:h-[calc(100dvh-18.5rem)]">
        <div className="grid grid-cols-7 border-b border-border bg-header">
          {DAY_HEADS.map((day) => (
            <div key={day} className="px-2 py-1.5 text-center text-sm font-medium text-secondary">
              {day}
            </div>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-7">
            {monthCells(anchor).map((cell) => {
              const key = toDateKey(cell);
              const dayEvents = eventsByDate.get(key) ?? [];
              const { allDay, timed } = splitByTime(dayEvents);
              const ordered = [...allDay, ...timed];
              const inMonth = isSameMonth(cell, anchor);
              const isToday = key === todayKey;
              return (
                <div
                  key={key}
                  className={cn(
                    "relative flex min-h-[7.5rem] min-w-0 flex-col gap-1 border-r border-b border-border p-1.5 [&:nth-child(7n)]:border-r-0",
                    !inMonth && "bg-surface",
                    inMonth && dayTint(dayEvents),
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDay(key)}
                    aria-label={`Everything on ${key}`}
                    className="absolute inset-0 hover:bg-surface/60"
                  />
                  <div className="pointer-events-none relative flex items-center justify-between gap-1">
                    {timed.length > 0 ? (
                      <Badge className="min-w-0 truncate">
                        {timed.length} {timed.length === 1 ? "class" : "classes"}
                      </Badge>
                    ) : (
                      <span />
                    )}
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm",
                        isToday ? "bg-action font-semibold text-action-text" : "text-secondary",
                        !inMonth && !isToday && "opacity-50",
                      )}
                    >
                      {cell.getUTCDate()}
                    </span>
                  </div>
                  <div className="pointer-events-none relative flex min-w-0 flex-col gap-1">
                    {ordered.slice(0, MONTH_PREVIEW).map((event) => (
                      <EventChip key={event.id} event={event} />
                    ))}
                    {ordered.length > MONTH_PREVIEW && (
                      <button
                        type="button"
                        onClick={() => onSelectDay(key)}
                        className="pointer-events-auto self-start rounded px-1.5 text-left text-xs text-secondary hover:bg-surface hover:text-primary"
                      >
                        +{ordered.length - MONTH_PREVIEW} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function defaultAgendaKey(anchor: Date, todayKey: string): string {
  const today = new Date(`${todayKey}T00:00:00.000Z`);
  return isSameMonth(today, anchor)
    ? todayKey
    : toDateKey(new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1)));
}

function MiniMonth({
  anchor,
  eventsByDate,
  todayKey,
  selectedKey,
  onSelect,
}: {
  anchor: Date;
  eventsByDate: Map<string, CalendarEvent[]>;
  todayKey: string;
  selectedKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-0.5 rounded-lg border border-border p-2">
      {DAY_HEADS.map((day) => (
        <span key={day} className="pb-1 text-center text-xs text-secondary">
          {day.charAt(0)}
        </span>
      ))}
      {monthCells(anchor).map((cell) => {
        const key = toDateKey(cell);
        const dayEvents = eventsByDate.get(key) ?? [];
        const kinds = [...new Set(dayEvents.map((event) => event.kind))].slice(0, 4);
        const selected = key === selectedKey;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelect(key)}
            aria-pressed={selected}
            aria-label={`${formatDate(cell)}, ${dayEvents.length} scheduled`}
            className={cn(
              "flex aspect-square min-w-0 flex-col items-center justify-center gap-1 rounded-lg text-sm tabular-nums transition-colors",
              selected ? "bg-action text-action-text" : "hover:bg-surface",
              !selected && key === todayKey && "font-bold text-error",
              !selected &&
                key !== todayKey &&
                !isSameMonth(cell, anchor) &&
                "text-secondary opacity-60",
              !selected && key !== todayKey && isSameMonth(cell, anchor) && "text-primary",
            )}
          >
            {cell.getUTCDate()}
            <span className="flex h-1 gap-0.5">
              {kinds.map((kind) => (
                <span key={kind} className={cn("h-1 w-1 rounded-full", KIND_DOT[kind])} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function MonthSummary({ anchor, events }: { anchor: Date; events: CalendarEvent[] }) {
  const inMonth = events.filter((event) =>
    isSameMonth(new Date(`${event.date}T00:00:00.000Z`), anchor),
  );
  return (
    <dl className="flex flex-col gap-1.5 px-1 text-sm">
      {(Object.keys(KIND_PLURAL) as CalendarEventKind[]).map((kind) => (
        <div key={kind} className="flex items-center justify-between gap-2">
          <dt className="flex items-center gap-2 text-secondary">
            <span className={cn("h-2 w-2 rounded-full", KIND_DOT[kind])} aria-hidden />
            {KIND_PLURAL[kind]}
          </dt>
          <dd className="font-medium text-primary tabular-nums">
            {inMonth.filter((event) => event.kind === kind).length}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function AgendaRow({ event }: { event: CalendarEvent }) {
  return (
    <EventTrigger
      event={event}
      className={cn(
        "grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3 rounded-r-lg border-l-[3px] py-2.5 pr-4 pl-3 transition hover:-translate-y-0.5 hover:shadow-pop sm:grid-cols-[5.5rem_minmax(0,1fr)_auto]",
        KIND_BAR[event.kind],
      )}
    >
      <span className="text-xs text-secondary tabular-nums">
        {event.startMinute === undefined ? (
          "All day"
        ) : (
          <>
            {formatTime(event.startMinute)}
            <br />
            {formatTime(event.endMinute ?? event.startMinute + 60)}
          </>
        )}
      </span>
      <span className="min-w-0">
        <span
          className={cn(
            "block truncate text-sm font-medium text-primary",
            event.cancelled && "text-secondary line-through",
          )}
        >
          {event.title}
        </span>
        {event.subtitle && (
          <span className="block truncate text-xs text-secondary">{event.subtitle}</span>
        )}
      </span>
      <span className="hidden text-xs font-medium text-secondary sm:block">
        {KIND_LABEL[event.kind]}
      </span>
    </EventTrigger>
  );
}

function AgendaGroup({ title, events }: { title: string; events: CalendarEvent[] }) {
  if (events.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium tracking-wide text-secondary uppercase">{title}</h3>
      <ul className="flex flex-col gap-3">
        {events.map((event) => (
          <li key={event.id}>
            <AgendaRow event={event} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function KindLegend({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-x-4 gap-y-1.5", className)}>
      {(Object.keys(KIND_LABEL) as CalendarEventKind[]).map((kind) => (
        <span key={kind} className="inline-flex items-center gap-1.5 text-xs text-secondary">
          <span className={cn("h-2.5 w-2.5 rounded-sm", KIND_DOT[kind])} aria-hidden />
          {KIND_LABEL[kind]}
        </span>
      ))}
    </div>
  );
}

function AgendaDay({
  dayKey,
  eventsByDate,
  role,
}: {
  dayKey: string;
  eventsByDate: Map<string, CalendarEvent[]>;
  role: Role;
}) {
  const dayEvents = eventsByDate.get(dayKey) ?? [];
  return (
    <div className="flex min-w-0 flex-col gap-5 md:h-full">
      <div>
        <h2 className="text-lg font-semibold text-primary">{dayHeading(dayKey)}</h2>
        <p className="text-sm text-secondary">{daySummary(dayEvents)}</p>
      </div>
      <div className="flex flex-col gap-5 md:min-h-0 md:flex-1 md:overflow-y-auto md:pr-2">
        <DayEventList events={dayEvents} />
        <DayActions role={role} dayKey={dayKey} />
      </div>
    </div>
  );
}

function dayHeading(dayKey: string): string {
  return formatDateLong(new Date(`${dayKey}T00:00:00.000Z`));
}

function daySummary(events: CalendarEvent[]): string {
  const { allDay, timed } = splitByTime(events);
  const classes = `${timed.length} ${timed.length === 1 ? "class" : "classes"}`;
  const others = `${allDay.length} other ${allDay.length === 1 ? "item" : "items"}`;
  return `${classes} · ${others}`;
}

function timeSlots(timed: CalendarEvent[]): [number, CalendarEvent[]][] {
  const slots = new Map<number, CalendarEvent[]>();
  for (const event of [...timed].sort((a, b) => (a.startMinute ?? 0) - (b.startMinute ?? 0))) {
    const start = event.startMinute ?? 0;
    slots.set(start, [...(slots.get(start) ?? []), event]);
  }
  return [...slots];
}

function DayEventList({ events }: { events: CalendarEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-secondary">Nothing scheduled on this day.</p>;
  }
  const { allDay, timed } = splitByTime(events);
  return (
    <>
      <AgendaGroup title="All day" events={allDay} />
      {timeSlots(timed).map(([start, slot]) => (
        <AgendaGroup key={start} title={formatTime(start)} events={slot} />
      ))}
    </>
  );
}

function DayActions({
  role,
  dayKey,
  onNavigate,
}: {
  role: Role;
  dayKey: string;
  onNavigate?: () => void;
}) {
  const actions = calendarDayActions(role);
  if (actions.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-primary">Apply for This Day</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {actions.map((action) => (
          <li key={action.key}>
            <Link
              href={calendarActionHref(action, dayKey)}
              onClick={onNavigate}
              className="flex h-full flex-col gap-1 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
            >
              <span className="flex items-center gap-2">
                <action.icon className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                <span className="text-sm font-medium text-primary">{action.label}</span>
              </span>
              <span className="text-sm text-secondary">{action.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ALL_DAY_PREVIEW = 2;

function WeekGrid({
  anchor,
  eventsByDate,
  todayKey,
  onSelectDay,
}: {
  anchor: Date;
  eventsByDate: Map<string, CalendarEvent[]>;
  todayKey: string;
  onSelectDay: (key: string) => void;
}) {
  const weekStart = addDays(anchor, -anchor.getUTCDay());
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const hours = Array.from({ length: HOUR_END - HOUR_START }, (_, index) => HOUR_START + index);

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <div className="flex min-w-[52rem] flex-col md:h-[calc(100dvh-18.5rem)]">
        <div className="grid grid-cols-[3.5rem_repeat(7,1fr)] bg-surface">
          <div />
          {days.map((day) => {
            const key = toDateKey(day);
            const isToday = key === todayKey;
            return (
              <div key={key} className="border-b border-l border-border px-2 py-1.5 text-center">
                <p className="text-sm text-secondary">{DAY_HEADS[day.getUTCDay()]}</p>
                <p
                  className={cn(
                    "mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-base",
                    isToday ? "bg-action font-semibold text-action-text" : "text-primary",
                  )}
                >
                  {day.getUTCDate()}
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid min-h-16 grid-cols-[3.5rem_repeat(7,1fr)]">
          <div className="p-1 pr-2 text-right text-xs text-secondary">All day</div>
          {days.map((day) => {
            const key = toDateKey(day);
            const allDay = (eventsByDate.get(key) ?? []).filter(
              (event) => event.startMinute === undefined,
            );
            return (
              <div key={key} className="flex flex-col gap-0.5 border-b border-l border-border p-1">
                {allDay.slice(0, ALL_DAY_PREVIEW).map((event) => (
                  <EventChip key={event.id} event={event} />
                ))}
                {allDay.length > ALL_DAY_PREVIEW && (
                  <button
                    type="button"
                    onClick={() => onSelectDay(key)}
                    className="px-1.5 text-left text-xs text-secondary hover:text-primary hover:underline"
                  >
                    +{allDay.length - ALL_DAY_PREVIEW} more
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pt-2">
          <div className="relative grid grid-cols-[3.5rem_repeat(7,1fr)]">
            <div>
              {hours.map((hour) => (
                <div
                  key={hour}
                  className="relative pr-2 text-right"
                  style={{ height: HOUR_HEIGHT }}
                >
                  <span className="absolute -top-2 right-2 text-xs text-secondary">
                    {hour % 12 === 0 ? 12 : hour % 12}
                    {hour < 12 ? "AM" : "PM"}
                  </span>
                </div>
              ))}
            </div>
            {days.map((day) => {
              const timed = (eventsByDate.get(toDateKey(day)) ?? []).filter(
                (event) => event.startMinute !== undefined,
              );
              return (
                <div key={toDateKey(day)} className="relative border-l border-border">
                  {hours.map((hour) => (
                    <button
                      key={hour}
                      type="button"
                      onClick={() => onSelectDay(toDateKey(day))}
                      aria-label={`Everything on ${toDateKey(day)}`}
                      className="block w-full border-b border-border hover:bg-surface/60"
                      style={{ height: HOUR_HEIGHT }}
                    />
                  ))}
                  {timed.map((event) => {
                    const start = event.startMinute as number;
                    const end = event.endMinute ?? start + 60;
                    const visibleStart = Math.max(start, HOUR_START * 60);
                    const visibleEnd = Math.min(end, HOUR_END * 60);
                    if (visibleEnd <= visibleStart) return null;
                    const top = ((visibleStart - HOUR_START * 60) / 60) * HOUR_HEIGHT;
                    const height = Math.max(((visibleEnd - visibleStart) / 60) * HOUR_HEIGHT, 20);
                    return (
                      <div
                        key={event.id}
                        className="absolute right-0.5 left-0.5 overflow-hidden"
                        style={{ top, height }}
                      >
                        <EventTrigger
                          event={event}
                          className={cn(
                            "flex h-full flex-col rounded-r border-l-[3px] px-1.5 py-0.5 text-xs leading-tight text-primary hover:brightness-125",
                            KIND_BAR[event.kind],
                            event.cancelled && "text-secondary line-through opacity-70",
                          )}
                        >
                          <span className="truncate font-medium">{event.title}</span>
                          <span className="truncate">{formatTimeRange(start, end)}</span>
                        </EventTrigger>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CalendarView({
  events,
  anchorDate,
  todayKey,
  mode,
  role,
}: {
  events: CalendarEvent[];
  anchorDate: string;
  todayKey: string;
  mode: CalendarMode;
  role: Role;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [agendaPick, setAgendaPick] = useState<string | null>(null);

  const anchor = useMemo(() => new Date(`${anchorDate}T00:00:00.000Z`), [anchorDate]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const list = map.get(event.date);
      if (list) list.push(event);
      else map.set(event.date, [event]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.startMinute ?? -1) - (b.startMinute ?? -1));
    }
    return map;
  }, [events]);

  function go(nextAnchor: Date, nextMode: CalendarMode = mode) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", "calendar");
    params.set("mode", nextMode);
    params.set("date", toDateKey(nextAnchor));
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const previousMonth = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - 1, 1));
  const nextMonth = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 1));
  const previous = mode === "week" ? addDays(anchor, -7) : previousMonth;
  const next = mode === "week" ? addDays(anchor, 7) : nextMonth;
  const phoneStepsByMonth = mode === "week";
  const agendaKey =
    agendaPick && isSameMonth(new Date(`${agendaPick}T00:00:00.000Z`), anchor)
      ? agendaPick
      : defaultAgendaKey(anchor, todayKey);

  const heading = `${MONTH_NAMES[anchor.getUTCMonth()]} ${anchor.getUTCFullYear()}`;
  const dayEvents = dayKey ? (eventsByDate.get(dayKey) ?? []) : [];

  const agendaOnPhoneOnly = mode !== "agenda";

  return (
    <div className="flex flex-col gap-4">
      <EventPeekProvider>
        <Card className="flex flex-col">
          <CardBody className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setAgendaPick(todayKey);
                    go(new Date(`${todayKey}T00:00:00.000Z`));
                  }}
                >
                  Today
                </Button>
                {phoneStepsByMonth && (
                  <>
                    <StepButton
                      direction="previous"
                      onClick={() => go(previousMonth)}
                      className="md:hidden"
                    />
                    <StepButton
                      direction="next"
                      onClick={() => go(nextMonth)}
                      className="md:hidden"
                    />
                  </>
                )}
                <StepButton
                  direction="previous"
                  onClick={() => go(previous)}
                  className={cn(phoneStepsByMonth && "hidden md:flex")}
                />
                <StepButton
                  direction="next"
                  onClick={() => go(next)}
                  className={cn(phoneStepsByMonth && "hidden md:flex")}
                />
                <p className="ml-1 text-sm font-medium text-primary">{heading}</p>
              </div>

              <SegmentedToggle
                value={mode}
                onChange={(option) => go(anchor, option)}
                options={MODE_OPTIONS}
                ariaLabel="Calendar view"
                size="sm"
                className="hidden md:grid"
              />
            </div>

            {mode === "month" && (
              <div className="hidden md:block">
                <MonthGrid
                  anchor={anchor}
                  eventsByDate={eventsByDate}
                  todayKey={todayKey}
                  onSelectDay={setDayKey}
                />
              </div>
            )}
            {mode === "week" && (
              <div className="hidden md:block">
                <WeekGrid
                  anchor={anchor}
                  eventsByDate={eventsByDate}
                  todayKey={todayKey}
                  onSelectDay={setDayKey}
                />
              </div>
            )}
            <div
              className={cn(
                "flex flex-col gap-4 md:grid md:h-[calc(100dvh-16.5rem)] md:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)] md:gap-6",
                agendaOnPhoneOnly && "md:hidden",
              )}
            >
              <div className="flex flex-col gap-4 md:min-h-0 md:overflow-y-auto">
                <MiniMonth
                  anchor={anchor}
                  eventsByDate={eventsByDate}
                  todayKey={todayKey}
                  selectedKey={agendaKey}
                  onSelect={setAgendaPick}
                />
                <MonthSummary anchor={anchor} events={events} />
              </div>
              <div className="border-t border-border pt-4 md:min-h-0 md:border-t-0 md:border-l md:pt-0 md:pl-6">
                <AgendaDay dayKey={agendaKey} eventsByDate={eventsByDate} role={role} />
              </div>
            </div>

            {agendaOnPhoneOnly && <KindLegend className="hidden md:flex" />}
          </CardBody>
        </Card>

        <Modal
          open={dayKey !== null}
          onClose={() => setDayKey(null)}
          placement="right"
          title={dayKey ? dayHeading(dayKey) : ""}
          description={daySummary(dayEvents)}
          bodyClassName="gap-5 pt-0"
        >
          <DayEventList events={dayEvents} />
          {dayKey && <DayActions role={role} dayKey={dayKey} onNavigate={() => setDayKey(null)} />}
        </Modal>
      </EventPeekProvider>
    </div>
  );
}

function StepButton({
  direction,
  onClick,
  className,
}: {
  direction: "previous" | "next";
  onClick: () => void;
  className?: string;
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={direction === "previous" ? "Previous" : "Next"}
      onClick={onClick}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-lg text-secondary hover:bg-surface hover:text-primary",
        className,
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}
