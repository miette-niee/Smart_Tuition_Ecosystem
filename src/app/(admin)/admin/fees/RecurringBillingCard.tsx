"use client";

import { CalendarRange } from "lucide-react";
import { ActionButton } from "@/components/feature/ActionForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { cancelInvoiceSchedule } from "@/services/actions/billing";
import { monthLabel } from "@/lib/format";

export interface RecurringSchedule {
  id: string;
  studentName: string;
  monthsRemaining: number;
  lastBilledPeriod: string | null;
}

export function RecurringBillingCard({
  schedules,
}: {
  schedules: RecurringSchedule[];
}) {
  if (schedules.length === 0) {
    return (
      <EmptyState
        title="Nobody on a Recurring Schedule"
        description="Set one up from New Invoice → Set Up for the Whole Year."
      />
    );
  }

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">
            Students billed automatically every month
          </caption>
          <thead>
            <tr className="border-b border-border bg-surface">
              {["Student", "Months Left", "Last Billed", ""].map((header) => (
                <th
                  key={header}
                  scope="col"
                  className="px-4 py-2.5 text-left text-xs font-medium text-secondary"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {schedules.map((schedule) => (
              <tr
                key={schedule.id}
                className="border-b border-border last:border-b-0"
              >
                <td className="px-4 py-3">
                  <span className="flex items-center gap-1.5 font-medium text-primary">
                    <CalendarRange
                      className="h-3.5 w-3.5 shrink-0 text-secondary"
                      aria-hidden
                    />
                    {schedule.studentName}
                  </span>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {schedule.monthsRemaining} month
                  {schedule.monthsRemaining === 1 ? "" : "s"}
                </td>
                <td className="px-4 py-3 text-secondary">
                  {schedule.lastBilledPeriod
                    ? monthLabel(schedule.lastBilledPeriod)
                    : "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <ActionButton
                    action={cancelInvoiceSchedule}
                    fields={{ id: schedule.id }}
                    label="Cancel"
                    variant="ghostDanger"
                    size="sm"
                    confirm={`Stop billing ${schedule.studentName} automatically? Invoices already raised stay as they are.`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {schedules.map((schedule) => (
          <li
            key={schedule.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
          >
            <div className="flex items-center gap-2 text-sm">
              <CalendarRange
                className="h-4 w-4 shrink-0 text-secondary"
                aria-hidden
              />
              <span className="font-medium text-primary">
                {schedule.studentName}
              </span>
              <span className="text-secondary">
                {schedule.monthsRemaining} month
                {schedule.monthsRemaining === 1 ? "" : "s"} left
                {schedule.lastBilledPeriod
                  ? ` · last billed ${monthLabel(schedule.lastBilledPeriod)}`
                  : ""}
              </span>
            </div>
            <ActionButton
              action={cancelInvoiceSchedule}
              fields={{ id: schedule.id }}
              label="Cancel"
              variant="ghostDanger"
              size="sm"
              confirm={`Stop billing ${schedule.studentName} automatically? Invoices already raised stay as they are.`}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
