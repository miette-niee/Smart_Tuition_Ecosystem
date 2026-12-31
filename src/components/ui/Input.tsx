"use client";

import { forwardRef, useId } from "react";
import { cn } from "@/lib/cn";
import { Field, controlClasses, controlErrorClasses, readOnlyClasses } from "./Field";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
  error?: string;
  hint?: string;
  hideRequiredMark?: boolean;
  rightElement?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, hideRequiredMark, rightElement, className, id, required, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <Field
      label={label}
      htmlFor={inputId}
      error={error}
      hint={hint}
      required={required}
      hideRequiredMark={hideRequiredMark}
    >
      <div className="relative">
        <input
          {...props}
          id={inputId}
          ref={ref}
          required={required}
          aria-invalid={error ? true : undefined}
          className={cn(
            controlClasses,
            props.readOnly && readOnlyClasses,
            error && controlErrorClasses,
            rightElement && "pr-10",
            className,
          )}
        />
        {rightElement && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3">
            {rightElement}
          </div>
        )}
      </div>
    </Field>
  );
});

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: React.ReactNode;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    { label, error, hint, className, id, required, rows = 4, ...props },
    ref,
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
      <Field
        label={label}
        htmlFor={inputId}
        error={error}
        hint={hint}
        required={required}
      >
        <textarea
          {...props}
          rows={rows}
          id={inputId}
          ref={ref}
          required={required}
          aria-invalid={error ? true : undefined}
          className={cn(
            controlClasses,
            "h-auto resize-none py-2 leading-relaxed",
            error && controlErrorClasses,
            className,
          )}
        />
      </Field>
    );
  },
);
