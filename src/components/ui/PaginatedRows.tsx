"use client";

import { usePagedRows, Pagination } from "./Pagination";

export function PaginatedRows({
  caption,
  head,
  desktopRows,
  mobileCards,
}: {
  caption?: string;
  head: React.ReactNode;
  desktopRows: React.ReactNode[];
  mobileCards: React.ReactNode[];
}) {
  const { pageRows: pageDesktopRows, page, setPage, totalPages, from, to, total } =
    usePagedRows(desktopRows);
  const start = total === 0 ? 0 : from - 1;
  const pageMobileCards = mobileCards.slice(start, to);

  return (
    <div className="flex flex-col gap-3">
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>{head}</thead>
          <tbody>{pageDesktopRows}</tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">{pageMobileCards}</ul>

      <Pagination
        page={page}
        totalPages={totalPages}
        from={from}
        to={to}
        total={total}
        onChange={setPage}
      />
    </div>
  );
}
