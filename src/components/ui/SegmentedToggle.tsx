"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { iconMotion } from "./iconMotion";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  activeBgClassName?: string;
  activeTextClassName?: string;
}

const DEFAULT_ACTIVE_BG = "bg-action";
const DEFAULT_ACTIVE_TEXT = "text-action-text";

const SIZES = {
  md: { group: "h-11", option: "min-w-24 px-3" },
  sm: { group: "h-11 md:h-9", option: "min-w-24 px-3" },
  compact: { group: "h-11", option: "min-w-11 px-3" },
} as const;

export function SegmentedToggle<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  size = "md",
  className,
}: {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const active = options[activeIndex];

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn("relative grid shrink-0 rounded-lg border border-border bg-control p-0.5", SIZES[size].group, className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-0.5 bottom-0.5 left-0.5 rounded-md transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none",
          active?.activeBgClassName ?? DEFAULT_ACTIVE_BG,
        )}
        style={{
          width: `calc((100% - 0.25rem) / ${options.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "relative z-10 inline-flex h-full items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors duration-300",
            SIZES[size].option,
            value === option.value
              ? (option.activeTextClassName ?? DEFAULT_ACTIVE_TEXT)
              : "text-secondary hover:text-primary",
          )}
        >
          {option.icon && (
            <option.icon className="h-4 w-4 shrink-0" data-motion={iconMotion(option.icon)} aria-hidden />
          )}
          {option.label}
        </button>
      ))}
    </div>
  );
}
