import { cn } from "@/lib/cn";
import { EmptyState } from "./EmptyState";
import { PaginatedRows } from "./PaginatedRows";

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  render: (row: T) => React.ReactNode;
  hideLabelOnMobile?: boolean;
  className?: string;
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  empty,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: React.ReactNode;
  caption?: string;
}) {
  if (rows.length === 0) {
    return (
      <>{empty ?? <EmptyState title="Nothing Here Yet" description="" />}</>
    );
  }

  const head = (
    <tr className="border-b border-border bg-header">
      {columns.map((column) => (
        <th
          key={column.key}
          scope="col"
          className={cn(
            "px-4 py-2.5 text-left text-xs font-medium text-secondary",
            column.className,
          )}
        >
          {column.header}
        </th>
      ))}
    </tr>
  );

  const desktopRows = rows.map((row) => (
    <tr key={rowKey(row)} className="border-b border-border last:border-b-0">
      {columns.map((column) => (
        <td
          key={column.key}
          className={cn("px-4 py-3 text-primary", column.className)}
        >
          {column.render(row)}
        </td>
      ))}
    </tr>
  ));

  const mobileCards = rows.map((row) => (
    <li key={rowKey(row)} className="rounded-lg border border-border bg-bg p-4">
      <dl className="flex flex-col gap-2">
        {columns.map((column) => (
          <div
            key={column.key}
            className={cn(
              "flex items-start justify-between gap-4",
              column.hideLabelOnMobile && "justify-end pt-1",
            )}
          >
            {!column.hideLabelOnMobile && (
              <dt className="text-xs text-secondary">{column.header}</dt>
            )}
            <dd className="text-right text-sm text-primary">
              {column.render(row)}
            </dd>
          </div>
        ))}
      </dl>
    </li>
  ));

  return (
    <PaginatedRows
      caption={caption}
      head={head}
      desktopRows={desktopRows}
      mobileCards={mobileCards}
    />
  );
}
