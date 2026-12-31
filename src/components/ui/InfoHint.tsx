"use client";

import { useId, useState } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/cn";

export function InfoHint({
  text,
  label,
  className,
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <span className={cn("relative inline-flex", className)}>
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="-m-3.5 inline-flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:text-primary"
      >
        <Info className="h-3.5 w-3.5" aria-hidden />
      </button>

      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute top-6 left-1/2 z-30 w-56 -translate-x-1/2 rounded-lg border border-border bg-bg p-2.5 text-xs leading-relaxed font-normal text-primary normal-case shadow-sm"
        >
          {text}
        </span>
      )}
    </span>
  );
}
