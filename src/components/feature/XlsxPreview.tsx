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
      const XLSX = await import("xlsx");
      if (cancelled) return;
      const workbook = XLSX.read(buffer, { type: "array", nodim: true });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const used = sheet?.["!ref"] ? XLSX.utils.decode_range(sheet["!ref"]).e : null;
      const table = used
        ? XLSX.utils.sheet_to_json<string[]>(sheet, {
            header: 1,
            raw: false,
            blankrows: false,
            range: { s: { r: 0, c: 0 }, e: used },
          })
        : [];

      setRows(table.slice(0, MAX_ROWS));
      setExtraSheets(Math.max(0, workbook.SheetNames.length - 1));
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
