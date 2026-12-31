"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { Field, controlClasses, controlErrorClasses } from "./Field";
import { FLOATING_LAYER, useFloatingPosition } from "./useFloatingPosition";

const LIST_MAX_HEIGHT = 256;

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label?: React.ReactNode;
  error?: string;
  hint?: string;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  value?: string;
  defaultValue?: string;
  onChange?: (event: { target: { value: string } }) => void;
  "aria-label"?: string;
  opensUpward?: boolean;
}

export function Select({
  label,
  error,
  hint,
  options,
  placeholder,
  className,
  id,
  name,
  required,
  disabled,
  value,
  defaultValue,
  onChange,
  "aria-label": ariaLabel,
  opensUpward = false,
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const containerRef = useRef<HTMLDivElement>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const currentValue = isControlled ? value : internalValue;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const selected = options.find((option) => option.value === currentValue);
  const position = useFloatingPosition(triggerRef, open, {
    panelHeight: LIST_MAX_HEIGHT,
    forceUpward: opensUpward,
  });

  function commit(nextValue: string) {
    if (!isControlled) setInternalValue(nextValue);
    setOpen(false);

    const input = hiddenInputRef.current;
    if (input) {
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )?.set;
      nativeSetter?.call(input, nextValue);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    onChange?.({ target: { value: nextValue } });
  }

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target) && !listRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      const item = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
      item?.scrollIntoView({ block: "nearest" });
    });
  }, [open]);

  function openList() {
    setActiveIndex(options.findIndex((option) => option.value === currentValue));
    setOpen(true);
  }

  function moveActive(delta: number) {
    setActiveIndex((prev) => {
      let next = prev;
      for (let step = 0; step < options.length; step++) {
        next = (next + delta + options.length) % options.length;
        if (!options[next].disabled) break;
      }
      return next;
    });
  }

  function handleTriggerKeyDown(event: React.KeyboardEvent) {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList();
      } else {
        moveActive(event.key === "ArrowDown" ? 1 : -1);
      }
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) {
        openList();
      } else if (activeIndex >= 0) {
        const option = options[activeIndex];
        if (!option.disabled) commit(option.value);
      }
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <Field label={label} htmlFor={selectId} error={error} hint={hint} required={required}>
      <div ref={containerRef} className="relative">
        <input
          ref={hiddenInputRef}
          type="text"
          name={name}
          defaultValue={currentValue}
          aria-hidden="true"
          tabIndex={-1}
          className="hidden"
        />

        <button
          ref={triggerRef}
          type="button"
          id={selectId}
          aria-label={ariaLabel}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => {
            if (disabled) return;
            if (open) setOpen(false);
            else openList();
          }}
          onKeyDown={handleTriggerKeyDown}
          className={cn(
            controlClasses,
            "flex items-center justify-between gap-2 text-left",
            !selected && "text-secondary",
            error && controlErrorClasses,
            className,
          )}
        >
          <span className="min-w-0 truncate">{selected ? selected.label : (placeholder ?? "")}</span>
          <ChevronDown
            className={cn("h-4 w-4 shrink-0 text-secondary transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>

        {open && position && createPortal(
          <div
            ref={listRef}
            role="listbox"
            tabIndex={-1}
            style={position}
            className={cn(
              FLOATING_LAYER,
              "overflow-y-auto rounded-lg border border-border bg-bg py-1 shadow-lg",
            )}
          >
            {placeholder && (
              <button
                type="button"
                role="option"
                aria-selected={currentValue === ""}
                data-active={activeIndex === -1 ? "true" : undefined}
                onClick={() => commit("")}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-secondary hover:bg-surface",
                  currentValue === "" && "font-medium text-primary",
                )}
              >
                <Check className={cn("h-3.5 w-3.5 shrink-0", currentValue !== "" && "invisible")} aria-hidden />
                {placeholder}
              </button>
            )}
            {options.map((option, index) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === currentValue}
                disabled={option.disabled}
                data-active={index === activeIndex ? "true" : undefined}
                onClick={() => !option.disabled && commit(option.value)}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-primary hover:bg-surface disabled:cursor-not-allowed disabled:text-secondary disabled:hover:bg-transparent",
                  index === activeIndex && "bg-surface",
                  option.value === currentValue && "font-medium",
                )}
              >
                <Check
                  className={cn("h-3.5 w-3.5 shrink-0", option.value !== currentValue && "invisible")}
                  aria-hidden
                />
                <span className="min-w-0 truncate">{option.label}</span>
              </button>
            ))}
          </div>,
          document.body,
        )}
      </div>
    </Field>
  );
}
