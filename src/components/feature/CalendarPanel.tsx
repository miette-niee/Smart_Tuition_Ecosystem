import {
  getCalendarEvents,
  monthGridRange,
  weekRange,
  type CalendarRange,
} from "@/services/queries/calendar";
import { CalendarView, type CalendarMode } from "@/components/feature/CalendarView";
import { startOfToday } from "@/services/queries/common";
import { requireUser } from "@/middleware/auth/guards";
import { toDateKey } from "@/lib/dateTime";

export type { CalendarMode };

export function resolveCalendarMode(value: string | undefined): CalendarMode {
  return value === "week" || value === "agenda" ? value : "month";
}

export function resolveCalendarAnchor(value: string | undefined): Date {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return startOfToday();
}

function spanningRange(first: CalendarRange, second: CalendarRange): CalendarRange {
  return {
    from: first.from < second.from ? first.from : second.from,
    to: first.to > second.to ? first.to : second.to,
  };
}

export async function CalendarPanel({
  mode,
  anchor,
}: {
  mode: CalendarMode;
  anchor: Date;
}) {
  const user = await requireUser();
  const range: CalendarRange =
    mode === "week"
      ? spanningRange(weekRange(anchor), monthGridRange(anchor.getUTCFullYear(), anchor.getUTCMonth()))
      : monthGridRange(anchor.getUTCFullYear(), anchor.getUTCMonth());

  const events = await getCalendarEvents(user.role, user.id, range);

  return (
    <CalendarView
      events={events}
      anchorDate={toDateKey(anchor)}
      todayKey={toDateKey(startOfToday())}
      mode={mode}
      role={user.role}
    />
  );
}
