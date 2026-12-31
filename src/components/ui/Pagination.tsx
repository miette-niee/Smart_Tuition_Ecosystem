"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

export const CLIENT_PAGE_SIZE = 15;

export function usePagedRows<T>(
  rows: T[],
  options?: {
    pageSize?: number;
    initialPage?: number;
  },
) {
  const pageSize = options?.pageSize ?? CLIENT_PAGE_SIZE;
  const [page, setPage] = useState(options?.initialPage ?? 1);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * pageSize;
  const end = Math.min(start + pageSize, rows.length);
  return {
    pageRows: rows.slice(start, end),
    page: current,
    setPage,
    totalPages,
    from: rows.length === 0 ? 0 : start + 1,
    to: end,
    total: rows.length,
  };
}

const PAGE_WINDOW = 3;

function pageWindow(page: number, totalPages: number): number[] {
  const size = Math.min(PAGE_WINDOW, totalPages);
  const first = Math.min(Math.max(1, page - Math.floor(size / 2)), totalPages - size + 1);
  return Array.from({ length: size }, (_, index) => first + index);
}

const PAGE_BUTTON =
  "flex h-10 min-w-10 items-center justify-center rounded-lg border px-2 text-sm tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-40";

function StepButton({
  icon: Icon,
  label,
  target,
  disabled,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  target: number;
  disabled: boolean;
  onChange: (page: number) => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(target)}
      className={cn(PAGE_BUTTON, "border-border bg-bg text-primary enabled:hover:bg-surface")}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}

export function PageNav({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const atStart = page <= 1;
  const atEnd = page >= totalPages;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1.5">
      <StepButton icon={ChevronsLeft} label="First page" target={1} disabled={atStart} onChange={onChange} />
      <StepButton icon={ChevronLeft} label="Previous page" target={page - 1} disabled={atStart} onChange={onChange} />
      {pageWindow(page, totalPages).map((number) => (
        <button
          key={number}
          type="button"
          onClick={() => onChange(number)}
          aria-label={`Page ${number}`}
          aria-current={number === page ? "page" : undefined}
          className={cn(
            PAGE_BUTTON,
            number === page
              ? "border-action bg-action font-semibold text-action-text"
              : "border-border bg-bg text-primary hover:bg-surface",
          )}
        >
          {number}
        </button>
      ))}
      <StepButton icon={ChevronRight} label="Next page" target={page + 1} disabled={atEnd} onChange={onChange} />
      <StepButton icon={ChevronsRight} label="Last page" target={totalPages} disabled={atEnd} onChange={onChange} />
    </nav>
  );
}

export function Pagination({
  page,
  totalPages,
  from,
  to,
  total,
  onChange,
}: {
  page: number;
  totalPages: number;
  from: number;
  to: number;
  total: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col items-center gap-3 md:flex-row md:justify-between">
      <p className="text-sm text-secondary">
        {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)} record
        {total === 1 ? "" : "s"}
      </p>
      <PageNav page={page} totalPages={totalPages} onChange={onChange} />
    </div>
  );
}
