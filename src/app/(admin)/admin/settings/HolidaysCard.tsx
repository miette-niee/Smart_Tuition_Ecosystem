"use client";

import { Calendar } from "lucide-react";
import { ActionButton } from "@/components/feature/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { deleteHoliday } from "@/services/actions/admin";
import { formatDate } from "@/lib/format";

export interface HolidayRow {
  id: string;
  date: Date | string;
  label: string;
  type: "PUBLIC_HOLIDAY" | "CENTER_CLOSURE";
}

export function HolidaysCard({ holidays }: { holidays: HolidayRow[] }) {
  if (holidays.length === 0) {
    return (
      <EmptyState
        title="No Holidays Added"
        description="Only Sundays are blocked by default — add a date to close it too."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {holidays.map((holiday) => (
        <li
          key={holiday.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-primary">{holiday.label}</p>
              {holiday.type === "CENTER_CLOSURE" && <Badge tone="warning">Center Closure</Badge>}
            </div>
            <p className="flex items-center gap-1 text-xs text-secondary">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {formatDate(holiday.date)}
            </p>
          </div>
          <ActionButton
            action={deleteHoliday}
            fields={{ id: holiday.id }}
            label="Remove"
            icon="remove"
            variant="danger"
            confirm={`Remove ${holiday.label} from the holiday calendar? Replacement requests can be proposed for that date again.`}
          />
        </li>
      ))}
    </ul>
  );
}
