"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Columns3,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { InfoHint } from "./InfoHint";
import { Modal } from "./Modal";
import { PageNav } from "./Pagination";
import { Select } from "./Select";
import { formatNumber } from "@/lib/format";
import { PAGE_SIZES, type PageMeta } from "@/services/queries/table";

export interface DataColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  sortKey?: string;
  defaultHidden?: boolean;
  locked?: boolean;
  className?: string;
  hideLabelOnMobile?: boolean;
  hideOnMobileCard?: boolean;
  hint?: string;
}

export interface DataFilter {
  key: string;
  label: string;
  allLabel?: string;
  options: { value: string; label: string }[];
}

function FilterSheet({
  open,
  onClose,
  filters,
  valueOf,
  onPick,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  filters: DataFilter[];
  valueOf: (key: string) => string;
  onPick: (key: string, value: string) => void;
  onClear: () => void;
}) {
  const chip = (selected: boolean) =>
    cn(
      "min-h-10 rounded-full border px-4 text-sm transition-colors",
      selected
        ? "border-action bg-action font-medium text-action-text"
        : "border-border bg-bg text-primary active:bg-surface",
    );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Filters"
      footer={
        <div className="flex w-full gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClear}>
            Clear all
          </Button>
          <Button className="flex-1" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {filters.map((filter) => {
          const current = valueOf(filter.key);
          return (
            <section key={filter.key} className="flex flex-col gap-2.5">
              <h3 className="text-sm font-medium text-primary">
                {filter.label}
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={current === ""}
                  onClick={() => onPick(filter.key, "")}
                  className={chip(current === "")}
                >
                  {filter.allLabel ?? `All ${filter.label}`}
                </button>
                {filter.options.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={current === option.value}
                    onClick={() => onPick(filter.key, option.value)}
                    className={chip(current === option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </Modal>
  );
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  meta,
  filters = [],
  toolbarLeading,
  searchPlaceholder = "Search…",
  empty,
  caption,
  hideSearch = false,
  rowHref,
  rowLabel,
}: {
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  meta: PageMeta;
  filters?: DataFilter[];
  toolbarLeading?: React.ReactNode;
  searchPlaceholder?: string;
  empty?: React.ReactNode;
  caption?: string;
  hideSearch?: boolean;
  rowHref?: (row: T) => string;
  rowLabel?: (row: T) => string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const hidden = new Set(
    (searchParams.get("hide") ?? "").split(",").filter((v) => v && v !== "-"),
  );
  for (const column of columns) {
    if (column.defaultHidden && !searchParams.has("hide") && !column.locked) {
      hidden.add(column.key);
    }
  }

  const visible = columns.filter((column) => !hidden.has(column.key));
  const cardColumns = visible.filter(
    (column) => !(rowHref && column.hideOnMobileCard),
  );
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!columnsOpen) return;
    function onClickOutside(event: MouseEvent) {
      if (!columnsRef.current?.contains(event.target as Node)) {
        setColumnsOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [columnsOpen]);

  function apply(changes: Record<string, string | null>, resetPage = true) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    if (resetPage && !("page" in changes)) params.delete("page");
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  }

  const [term, setTerm] = useState(searchParams.get("q") ?? "");
  const currentQ = searchParams.get("q") ?? "";

  const [syncedQ, setSyncedQ] = useState(currentQ);
  if (syncedQ !== currentQ) {
    setSyncedQ(currentQ);
    setTerm(currentQ);
  }

  useEffect(() => {
    if (term === currentQ) return;
    const timer = setTimeout(() => apply({ q: term || null }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  const sort = searchParams.get("sort");
  const dir = searchParams.get("dir") === "desc" ? "desc" : "asc";

  function toggleSort(column: DataColumn<T>) {
    if (!column.sortKey) return;
    if (sort === column.sortKey) {
      apply({ sort: column.sortKey, dir: dir === "asc" ? "desc" : "asc" });
    } else {
      apply({ sort: column.sortKey, dir: "asc" });
    }
  }

  function toggleColumn(key: string) {
    const next = new Set(hidden);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    apply({ hide: next.size > 0 ? [...next].join(",") : "-" }, false);
  }

  const activeFilters = filters.filter((f) => searchParams.get(f.key));
  const hasQuery = Boolean(currentQ) || activeFilters.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        {toolbarLeading}
        {!hideSearch && (
          <div className="relative min-w-0 flex-1 sm:w-80 sm:flex-none">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
              aria-hidden
            />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search"
              aria-label={searchPlaceholder}
              className="h-11 w-full rounded-lg border border-border bg-field pr-9 pl-9 text-sm text-primary placeholder:text-secondary"
            />
            {term && (
              <button
                type="button"
                onClick={() => setTerm("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-secondary hover:text-error"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
        )}

        {filters.length > 0 && (
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            aria-label={`Filters${activeFilters.length > 0 ? `, ${activeFilters.length} active` : ""}`}
            aria-haspopup="dialog"
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-primary active:bg-surface md:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            {activeFilters.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-action px-1 text-[11px] font-semibold text-action-text">
                {activeFilters.length}
              </span>
            )}
          </button>
        )}

        {filters.map((filter) => (
          <div
            key={filter.key}
            className="hidden min-w-0 flex-col gap-1.5 md:flex"
          >
            <span className="text-xs text-secondary">{filter.label}</span>
            <Select
              aria-label={filter.label}
              value={searchParams.get(filter.key) ?? ""}
              onChange={(event) =>
                apply({ [filter.key]: event.target.value || null })
              }
              placeholder={filter.allLabel ?? `All ${filter.label}`}
              options={filter.options}
              className="sm:w-auto sm:min-w-40"
            />
          </div>
        ))}

        <div
          className="relative ml-auto hidden shrink-0 md:block"
          ref={columnsRef}
        >
          <Button
            variant="secondary"
            icon={Columns3}
            onClick={() => setColumnsOpen((open) => !open)}
            aria-expanded={columnsOpen}
          >
            Columns
          </Button>

          {columnsOpen && (
            <div className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-border bg-bg p-1">
              {columns
                .filter((column) => column.header)
                .map((column) => (
                  <label
                    key={column.key}
                    className={cn(
                      "flex min-h-11 items-center gap-2 rounded-md px-3 text-sm",
                      column.locked
                        ? "text-secondary"
                        : "cursor-pointer text-primary hover:bg-surface",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={!hidden.has(column.key)}
                      disabled={column.locked}
                      onChange={() => toggleColumn(column.key)}
                      className="h-4 w-4 accent-[var(--color-action)]"
                    />
                    {column.header}
                  </label>
                ))}
            </div>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        (empty ?? (
          <EmptyState
            title={
              hasQuery ? "Nothing Matches Those Filters" : "No Records Yet"
            }
            description={
              hasQuery
                ? "Try a different search term, or clear the filters."
                : undefined
            }
            action={
              hasQuery ? (
                <Button
                  variant="secondary"
                  onClick={() =>
                    apply(
                      Object.fromEntries([
                        ["q", null],
                        ...filters.map((f) => [f.key, null] as const),
                      ]),
                    )
                  }
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ))
      ) : (
        <>
          <div
            className={cn(
              "hidden overflow-x-auto rounded-lg border border-border md:block",
              pending && "opacity-60",
            )}
          >
            <table className="w-full border-collapse text-sm">
              {caption && <caption className="sr-only">{caption}</caption>}
              <thead>
                <tr className="border-b border-border bg-header">
                  {visible.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={
                        column.sortKey && sort === column.sortKey
                          ? dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className={cn(
                        "px-4 py-2.5 text-left text-xs font-medium text-secondary",
                        column.className,
                      )}
                    >
                      <span className="inline-flex items-center gap-1">
                        {column.sortKey ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(column)}
                            className="inline-flex items-center gap-1 hover:text-primary"
                          >
                            {column.header}
                            {sort === column.sortKey && (
                              <span aria-hidden>
                                {dir === "asc" ? "↑" : "↓"}
                              </span>
                            )}
                          </button>
                        ) : (
                          column.header
                        )}
                        {column.hint && (
                          <InfoHint
                            text={column.hint}
                            label={`What ${column.header} means`}
                          />
                        )}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className="border-b border-border last:border-b-0"
                  >
                    {visible.map((column) => (
                      <td
                        key={column.key}
                        className={cn(
                          "px-4 py-3 text-primary",
                          column.className,
                        )}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul
            className={cn(
              "flex flex-col gap-3 md:hidden",
              pending && "opacity-60",
            )}
          >
            {rows.map((row) => {
              const href = rowHref?.(row);
              return (
                <li
                  key={rowKey(row)}
                  className={cn(
                    "relative rounded-lg border border-border bg-bg p-4",
                    href && "transition-colors active:bg-surface",
                  )}
                >
                  {href && (
                    <Link
                      href={href}
                      aria-label={rowLabel?.(row) ?? "Open details"}
                      className="absolute inset-0 rounded-lg"
                    />
                  )}
                  <dl
                    className={cn(
                      "flex flex-col gap-2",
                      href &&
                        "pointer-events-none relative [&_a]:pointer-events-auto [&_button]:pointer-events-auto",
                    )}
                  >
                    {cardColumns.map((column) => (
                      <div
                        key={column.key}
                        className={cn(
                          "flex items-start justify-between gap-4",
                          column.hideLabelOnMobile && "justify-end pt-1",
                        )}
                      >
                        {!column.hideLabelOnMobile && (
                          <dt className="text-xs text-secondary">
                            {column.header}
                          </dt>
                        )}
                        <dd className="min-w-0 text-right text-sm text-primary">
                          {column.render(row)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="flex flex-col items-center gap-3 md:flex-row md:justify-between">
        <p className="flex items-center gap-2 text-sm text-secondary">
          {pending && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          )}
          {meta.total === 0
            ? "No records"
            : `${formatNumber(meta.from)}–${formatNumber(meta.to)} of ${formatNumber(meta.total)} record${meta.total === 1 ? "" : "s"}`}
        </p>

        <div className="flex flex-col-reverse items-center gap-3 sm:flex-row">
          <div className="flex items-center gap-2 text-sm text-secondary">
            Rows
            <Select
              aria-label="Rows per page"
              value={String(meta.pageSize)}
              onChange={(event) => apply({ pageSize: event.target.value })}
              options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))}
              className="h-10 w-auto min-w-20"
              opensUpward
            />
          </div>

          {meta.totalPages > 1 && (
            <PageNav
              page={meta.page}
              totalPages={meta.totalPages}
              onChange={(page) => apply({ page: String(page) }, false)}
            />
          )}
        </div>
      </div>

      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        valueOf={(key) => searchParams.get(key) ?? ""}
        onPick={(key, value) => apply({ [key]: value || null })}
        onClear={() =>
          apply(Object.fromEntries(filters.map((f) => [f.key, null] as const)))
        }
      />
    </div>
  );
}
