"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { GraduationCap } from "lucide-react";
import type { ChildSummary } from "@/services/queries/parent";
import { cn } from "@/lib/cn";

function useSlidingIndicator(activeKey: string) {
  const containerRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return;

    function place() {
      const target = container?.querySelector<HTMLElement>(`[data-key="${activeKey}"]`);
      if (!target || !indicator) return;
      indicator.style.width = `${target.offsetWidth}px`;
      indicator.style.height = `${target.offsetHeight}px`;
      indicator.style.transform = `translate(${target.offsetLeft}px, ${target.offsetTop}px)`;
      requestAnimationFrame(() => indicator.setAttribute("data-ready", ""));
    }

    place();
    const observer = new ResizeObserver(place);
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeKey]);

  return { containerRef, indicatorRef };
}

export function ChildSwitcher({
  options,
  selectedId,
}: {
  options: ChildSummary[];
  selectedId: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null);
  const shownId = pending && pending.from === selectedId ? pending.to : selectedId;
  const { containerRef, indicatorRef } = useSlidingIndicator(shownId);

  if (options.length <= 1) return null;

  return (
    <div
      ref={containerRef}
      className="relative flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg border border-border bg-surface p-1"
    >
      <span
        ref={indicatorRef}
        aria-hidden
        className="absolute top-0 left-0 rounded-md bg-bg shadow-sm data-ready:transition-[transform,width] data-ready:duration-300 data-ready:ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none"
      />
      {options.map((child) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("child", child.studentId);
        const active = child.studentId === shownId;
        return (
          <Link
            key={child.studentId}
            data-key={child.studentId}
            href={`${pathname}?${params.toString()}`}
            onClick={() => setPending({ from: selectedId, to: child.studentId })}
            aria-current={child.studentId === selectedId ? "true" : undefined}
            className={cn(
              "relative z-10 flex min-h-11 flex-col justify-center rounded-md px-3 py-1 text-sm whitespace-nowrap transition-colors duration-300",
              active ? "font-medium text-primary" : "text-secondary hover:text-primary",
            )}
          >
            {child.name}
            <span className="inline-flex items-center gap-1.5 text-xs font-normal text-secondary">
              <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
              {child.gradeLevel}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
