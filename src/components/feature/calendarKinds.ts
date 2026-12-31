import { formatTimeRange } from "@/lib/format";
import type { CalendarEvent, CalendarEventKind } from "@/services/queries/calendar";

export const KIND_LABEL: Record<CalendarEventKind, string> = {
  CLASS: "Class",
  HOLIDAY: "Public holiday",
  CLOSURE: "Centre closed",
  HOMEWORK: "Homework due",
  QUIZ: "Quiz due",
  INVOICE: "Invoice due",
  LEAVE: "Leave",
};

export const KIND_BAR: Record<CalendarEventKind, string> = {
  CLASS: "border-l-tint-blue bg-class-surface",
  HOLIDAY: "border-l-success bg-success-surface",
  CLOSURE: "border-l-error bg-error-surface",
  HOMEWORK: "border-l-warning bg-warning-surface",
  QUIZ: "border-l-caution bg-caution-surface",
  INVOICE: "border-l-error bg-error-surface",
  LEAVE: "border-l-secondary/50 bg-surface",
};

export const KIND_PLURAL: Record<CalendarEventKind, string> = {
  CLASS: "Classes",
  HOLIDAY: "Public holidays",
  CLOSURE: "Centre closures",
  HOMEWORK: "Homework due",
  QUIZ: "Quizzes due",
  INVOICE: "Invoices due",
  LEAVE: "Leave",
};

export const KIND_DOT: Record<CalendarEventKind, string> = {
  CLASS: "bg-tint-blue",
  HOLIDAY: "bg-success",
  CLOSURE: "bg-error",
  HOMEWORK: "bg-warning",
  QUIZ: "bg-caution",
  INVOICE: "bg-error",
  LEAVE: "ring-1 ring-inset ring-secondary",
};

export function eventWhen(event: CalendarEvent): string {
  return event.startMinute === undefined
    ? "All day"
    : formatTimeRange(event.startMinute, event.endMinute ?? event.startMinute + 60);
}
