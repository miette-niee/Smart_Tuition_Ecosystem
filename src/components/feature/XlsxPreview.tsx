"use client";

import { useEffect, useState } from "react";
import { SpreadsheetGrid } from "@/components/feature/SpreadsheetGrid";

const MAX_ROWS = 200;

export function XlsxPreview({ url, fileName }: { url: string; fileName: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [rows, setRows] = useState<string[][]>([]);
  const [extraSheets, setExtraSheets] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      const buffer = await response.arrayBuffer();
      if (cancelled) return;
      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      if (cancelled) return;

      const sheet = workbook.worksheets[0];
      const table: string[][] = [];
      sheet?.eachRow((row) => {
        if (table.length >= MAX_ROWS) return;
        const cells: string[] = [];
        row.eachCell({ includeEmpty: true }, (cell) => {
          const value = cell.value;
          cells.push(value === null || value === undefined ? "" : String(cell.text ?? value));
        });
        table.push(cells);
      });

      setRows(table);
      setExtraSheets(Math.max(0, workbook.worksheets.length - 1));
      setStatus("ready");
    })().catch(() => {
      if (!cancelled) setStatus("failed");
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (status === "loading") {
    return <p className="py-10 text-center text-sm text-secondary">Rendering {fileName}…</p>;
  }
  if (status === "failed" || rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-secondary">
        <p>This file couldn&rsquo;t be rendered here.</p>
        <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">
          Download {fileName}
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <SpreadsheetGrid rows={rows} />
      {(rows.length >= MAX_ROWS || extraSheets > 0) && (
        <p className="text-xs text-secondary">
          {rows.length >= MAX_ROWS && `Showing the first ${MAX_ROWS} rows`}
          {rows.length >= MAX_ROWS && extraSheets > 0 && " — "}
          {extraSheets > 0 && `${extraSheets} more sheet${extraSheets === 1 ? "" : "s"} not shown`} —{" "}
          <a href={url} target="_blank" rel="noopener noreferrer" className="underline">
            download the file
          </a>{" "}
          for the rest.
        </p>
      )}
    </div>
  );
}
