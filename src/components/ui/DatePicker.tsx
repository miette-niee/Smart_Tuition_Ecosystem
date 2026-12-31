"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDateLong } from "@/lib/format";
import { fromDateKey } from "@/lib/monthGrid";
import { Field, controlClasses, controlErrorClasses, readOnlyClasses } from "./Field";
import { MonthCalendar } from "./MonthCalendar";
import { FLOATING_LAYER, useFloatingPosition } from "./useFloatingPosition";

const CALENDAR_HEIGHT = 360;
const CALENDAR_WIDTH = 288;

export interface DatePickerProps {
  label?: React.ReactNode;
  error?: string;
  hint?: string;
  mode?: "date" | "time";
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (event: { target: { value: string } }) => void;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
}

export function DatePicker({ mode = "date", ...props }: DatePickerProps) {
  return mode === "time" ? <TimeField {...props} /> : <DateField {...props} />;
}

function TimeField({
  label,
  error,
  hint,
  id,
  required,
  className,
  ...props
}: Omit<DatePickerProps, "mode">) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <Field label={label} htmlFor={inputId} error={error} hint={hint} required={required}>
      <input
        {...props}
        type="time"
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        className={cn(controlClasses, error && controlErrorClasses, className)}
      />
    </Field>
  );
}

function DateField({
  label,
  error,
  hint,
  id,
  name,
  value,
  defaultValue,
  onChange,
  required,
  disabled,
  readOnly,
  min,
  max,
  placeholder = "Select a date",
  className,
  "aria-label": ariaLabel,
}: Omit<DatePickerProps, "mode">) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const currentValue = isControlled ? value : internalValue;
  const selectedDay = fromDateKey(currentValue);

  const [open, setOpen] = useState(false);
  const position = useFloatingPosition(triggerRef, open, {
    panelHeight: CALENDAR_HEIGHT,
    panelWidth: CALENDAR_WIDTH,
  });

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || isControlled) return;
    const restoreDefault = () => setInternalValue(defaultValue ?? "");
    form.addEventListener("reset", restoreDefault);
    return () => form.removeEventListener("reset", restoreDefault);
  }, [isControlled, defaultValue]);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsidePress(event: MouseEvent) {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", closeOnOutsidePress);
    return () => document.removeEventListener("mousedown", closeOnOutsidePress);
  }, [open]);

  function closeCalendar() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function commit(nextValue: string) {
    if (!isControlled) setInternalValue(nextValue);
    onChange?.({ target: { value: nextValue } });
    closeCalendar();
  }

  const locked = disabled || readOnly;

  return (
    <Field label={label} htmlFor={triggerId} error={error} hint={hint} required={required}>
      <div
        ref={containerRef}
        className="relative"
        onBlur={(event) => {
          const next = event.relatedTarget as Node;
          if (open && !containerRef.current?.contains(next) && !popoverRef.current?.contains(next)) {
            setOpen(false);
          }
        }}
      >
        <input
          ref={inputRef}
          name={name}
          value={currentValue}
          onChange={() => {}}
          onFocus={() => triggerRef.current?.focus()}
          required={required}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        />

        <button
          ref={triggerRef}
          type="button"
          id={triggerId}
          aria-label={ariaLabel}
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (locked) return;
            if (open) setOpen(false);
            else setOpen(true);
          }}
          onKeyDown={(event) => {
            if (locked || open || event.key !== "ArrowDown") return;
            event.preventDefault();
            setOpen(true);
          }}
          className={cn(
            controlClasses,
            "flex items-center justify-between gap-2 text-left",
            !selectedDay && "text-secondary",
            readOnly && readOnlyClasses,
            error && controlErrorClasses,
            className,
          )}
        >
          <span className="min-w-0 truncate">
            {selectedDay ? formatDateLong(selectedDay) : !readOnly && placeholder}
          </span>
          <CalendarDays className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
        </button>

        {open && position && createPortal(
          <div
            ref={popoverRef}
            style={{ top: position.top, bottom: position.bottom, left: position.left }}
            className={cn(FLOATING_LAYER, "animate-pop-in motion-reduce:animate-none")}
          >
            <MonthCalendar
              value={currentValue}
              min={min}
              max={max}
              onSelect={commit}
              onClear={() => commit("")}
              onClose={closeCalendar}
            />
          </div>,
          document.body,
        )}
      </div>
    </Field>
  );
}
