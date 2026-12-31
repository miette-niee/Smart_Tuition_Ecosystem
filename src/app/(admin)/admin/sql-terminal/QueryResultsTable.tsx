"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { Table, type Column } from "@/components/ui/Table";
import { Input } from "@/components/ui/Input";

interface IndexedRow {
  index: number;
  row: Record<string, unknown>;
}

type SortDirection = "asc" | "desc";

function cellText(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

/** The query-results grid — reuses the app's shared Table (search, sortable
 * headers, 15-per-page pagination) rather than a bespoke hand-rolled
 * <table>, so it looks and behaves like every other list in the app. */
export function QueryResultsTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: Record<string, unknown>[];
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ column: string; direction: SortDirection } | null>(null);

  const indexedRows = useMemo<IndexedRow[]>(() => rows.map((row, index) => ({ index, row })), [rows]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return indexedRows;
    return indexedRows.filter(({ row }) =>
      columns.some((column) => cellText(row[column]).toLowerCase().includes(term)),
    );
  }, [indexedRows, columns, search]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const { column, direction } = sort;
    const factor = direction === "asc" ? 1 : -1;
    return [...filtered].sort(
      (a, b) => cellText(a.row[column]).localeCompare(cellText(b.row[column]), undefined, { numeric: true }) * factor,
    );
  }, [filtered, sort]);

  function toggleSort(column: string) {
    setSort((prev) => {
      if (!prev || prev.column !== column) return { column, direction: "asc" };
      if (prev.direction === "asc") return { column, direction: "desc" };
      return null;
    });
  }

  const tableColumns: Column<IndexedRow>[] = columns.map((column) => ({
    key: column,
    header: (
      <button
        type="button"
        onClick={() => toggleSort(column)}
        className="flex items-center gap-1 whitespace-nowrap hover:text-primary"
      >
        {column}
        {sort?.column === column ? (
          sort.direction === "asc" ? (
            <ArrowUp className="h-3 w-3" aria-hidden />
          ) : (
            <ArrowDown className="h-3 w-3" aria-hidden />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden />
        )}
      </button>
    ),
    render: ({ row }) =>
      row[column] === null || row[column] === undefined ? (
        <span className="text-secondary">NULL</span>
      ) : (
        <span className="whitespace-nowrap">{String(row[column])}</span>
      ),
  }));

  return (
    <div className="flex flex-col gap-3">
      <div className="relative max-w-xs">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-secondary" aria-hidden />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search results…"
          className="pl-8"
        />
      </div>
      <Table columns={tableColumns} rows={sorted} rowKey={(entry) => String(entry.index)} />
    </div>
  );
}
