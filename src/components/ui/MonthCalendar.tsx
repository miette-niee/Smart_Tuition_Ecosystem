"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { addDays, startOfToday, toDateKey } from "@/lib/dateTime";
import { formatDateLong } from "@/lib/format";
import {
  DAY_HEADS,
  MONTH_NAMES,
  addMonths,
  fromDateKey,
  isSameMonth,
  monthCells,
  startOfMonth,
} from "@/lib/monthGrid";

const KEY_MOVES: Record<string, (day: Date, shift: boolean) => Date> = {
  ArrowLeft: (day) => addDays(day, -1),
  ArrowRight: (day) => addDays(day, 1),
  ArrowUp: (day) => addDays(day, -7),
  ArrowDown: (day) => addDays(day, 7),
  Home: (day) => addDays(day, -day.getUTCDay()),
  End: (day) => addDays(day, 6 - day.getUTCDay()),
  PageUp: (day, shift) => addMonths(day, shift ? -12 : -1),
  PageDown: (day, shift) => addMonths(day, shift ? 12 : 1),
};

function clampKey(key: string, min?: string, max?: string): string {
  if (min && key < min) return min;
  if (max && key > max) return max;
  return key;
}

export function MonthCalendar({
  value,
  min,
  max,
  onSelect,
  onClear,
  onClose,
}: {
  value: string;
  min?: string;
  max?: string;
  onSelect: (key: string) => void;
  onClear?: () => void;
  onClose: () => void;
}) {
  const todayKey = toDateKey(startOfToday());
  const [focusKey, setFocusKey] = useState(() => clampKey(value || todayKey, min, max));
  const [anchor, setAnchor] = useState(() => startOfMonth(fromDateKey(focusKey)!));
  const gridRef = useRef<HTMLDivElement>(null);
  const wantsGridFocus = useRef(true);
  const focusDay = fromDateKey(focusKey)!;

  useEffect(() => {
    if (!wantsGridFocus.current) return;
    wantsGridFocus.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-key="${focusKey}"]`)?.focus();
  }, [focusKey, anchor]);

  const outOfRange = (key: string) => Boolean((min && key < min) || (max && key > max));

  function moveFocus(day: Date) {
    const key = clampKey(toDateKey(day), min, max);
    wantsGridFocus.current = true;
    setFocusKey(key);
    const target = fromDateKey(key)!;
    if (!isSameMonth(target, anchor)) setAnchor(startOfMonth(target));
  }

  function changeMonth(months: number) {
    const next = addMonths(anchor, months);
    setAnchor(next);
    setFocusKey(clampKey(toDateKey(addMonths(focusDay, months)), min, max));
  }

  function handleGridKeyDown(event: React.KeyboardEvent) {
    const move = KEY_MOVES[event.key];
    if (!move) return;
    event.preventDefault();
    moveFocus(move(focusDay, event.shiftKey));
  }

  return (
    <div
      role="dialog"
      aria-label="Choose a date"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
      className="w-72 rounded-lg border border-border bg-bg p-3 shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 pb-2">
        <p className="pl-1 text-sm font-semibold text-primary" aria-live="polite">
          {MONTH_NAMES[anchor.getUTCMonth()]} {anchor.getUTCFullYear()}
        </p>
        <div className="flex gap-1">
          <MonthStep label="Previous month" icon={ChevronLeft} onClick={() => changeMonth(-1)} />
          <MonthStep label="Next month" icon={ChevronRight} onClick={() => changeMonth(1)} />
        </div>
      </div>

      <div
        ref={gridRef}
        role="grid"
        onKeyDown={handleGridKeyDown}
        className="grid grid-cols-7 gap-0.5"
      >
        {DAY_HEADS.map((day) => (
          <span
            key={day}
            role="columnheader"
            aria-label={day}
            className="pb-1 text-center text-xs text-secondary"
          >
            {day.charAt(0)}
          </span>
        ))}
        {monthCells(anchor).map((cell) => {
          const key = toDateKey(cell);
          const selected = key === value;
          const isToday = key === todayKey;
          return (
            <button
              key={key}
              type="button"
              role="gridcell"
              data-key={key}
              tabIndex={key === focusKey ? 0 : -1}
              disabled={outOfRange(key)}
              aria-selected={selected}
              aria-current={isToday ? "date" : undefined}
              aria-label={formatDateLong(cell)}
              onClick={() => onSelect(key)}
              className={cn(
                "flex aspect-square items-center justify-center rounded-lg text-sm tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-30",
                selected ? "bg-action text-action-text" : "enabled:hover:bg-surface",
                !selected && isToday && "font-bold text-error",
                !selected && !isToday && !isSameMonth(cell, anchor) && "text-secondary opacity-60",
                !selected && !isToday && isSameMonth(cell, anchor) && "text-primary",
              )}
            >
              {cell.getUTCDate()}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
        {onClear ? (
          <FooterAction onClick={onClear}>Clear</FooterAction>
        ) : (
          <span />
        )}
        <FooterAction disabled={outOfRange(todayKey)} onClick={() => onSelect(todayKey)}>
          Today
        </FooterAction>
      </div>
    </div>
  );
}

function MonthStep({
  label,
  icon: Icon,
  onClick,
}: {
  label: string;
  icon: typeof ChevronLeft;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-md text-secondary transition-colors hover:bg-surface hover:text-primary"
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}

function FooterAction({
  disabled,
  onClick,
  children,
}: {
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-md px-2 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
