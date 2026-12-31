"use client";

import { useRef } from "react";

const LENGTH = 6;

export function OtpInput({
  value,
  onChange,
  name,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  name?: string;
  autoFocus?: boolean;
}) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  function setDigitAt(index: number, digit: string) {
    const chars = value.padEnd(LENGTH, " ").split("");
    chars[index] = digit || " ";
    onChange(chars.join("").trimEnd());
  }

  function handleChange(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setDigitAt(index, "");
      return;
    }
    const chars = value.padEnd(LENGTH, " ").split("");
    for (let i = 0; i < digits.length && index + i < LENGTH; i++) {
      chars[index + i] = digits[i];
    }
    onChange(chars.join("").trimEnd());
    inputRefs.current[Math.min(index + digits.length, LENGTH - 1)]?.focus();
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (value[index] && value[index] !== " ") {
        setDigitAt(index, "");
      } else if (index > 0) {
        event.preventDefault();
        setDigitAt(index - 1, "");
        inputRefs.current[index - 1]?.focus();
      }
    } else if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-primary">Authenticator code</label>
      <div className="flex justify-between gap-2">
        {Array.from({ length: LENGTH }, (_, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={LENGTH - index}
            autoFocus={autoFocus && index === 0}
            value={value[index]?.trim() ?? ""}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onFocus={(event) => event.target.select()}
            className="h-14 w-full min-w-0 rounded-lg border border-border bg-field text-center text-xl font-semibold text-primary"
            aria-label={`Digit ${index + 1} of ${LENGTH}`}
          />
        ))}
      </div>
      {name && <input type="hidden" name={name} value={value} />}
    </div>
  );
}
