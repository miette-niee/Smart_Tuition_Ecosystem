"use client";

import { useState } from "react";
import { Field } from "./Field";
import { DatePicker } from "./DatePicker";

const DEFAULT_TIME = "09:00";

function splitDateTime(value: string): { date: string; time: string } {
  const [date = "", time = ""] = value.split("T");
  return { date, time: time.slice(0, 5) };
}

export function DateTimePicker({
  label,
  hint,
  error,
  name,
  value,
  defaultValue,
  onChange,
}: {
  label?: React.ReactNode;
  hint?: string;
  error?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (event: { target: { value: string } }) => void;
}) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const currentValue = isControlled ? value : internalValue;
  const { date, time } = splitDateTime(currentValue);

  function commit(nextDate: string, nextTime: string) {
    const combined = nextDate ? `${nextDate}T${nextTime || DEFAULT_TIME}` : "";
    if (!isControlled) setInternalValue(combined);
    onChange?.({ target: { value: combined } });
  }

  return (
    <Field label={label} hint={hint} error={error}>
      <input type="hidden" name={name} value={currentValue} />
      <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2">
        <DatePicker
          aria-label="Date"
          value={date}
          onChange={(event) => commit(event.target.value, time)}
        />
        <DatePicker
          mode="time"
          aria-label="Time"
          value={time}
          disabled={!date}
          onChange={(event) => commit(date, event.target.value)}
        />
      </div>
    </Field>
  );
}
