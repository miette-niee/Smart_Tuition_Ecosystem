"use client";

import { useEffect, useState } from "react";
import { SpreadsheetGrid } from "@/components/feature/SpreadsheetGrid";

const MAX_ROWS = 200;

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

export function CsvPreview({ url, fileName }: { url: string; fileName: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [rows, setRows] = useState<string[][]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      const text = await response.text();
      if (cancelled) return;
      setRows(parseCsv(text));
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

  const shown = rows.slice(0, MAX_ROWS);

  return (
    <div className="flex flex-col gap-2">
      <SpreadsheetGrid rows={shown} />
      {rows.length > shown.length && (
        <p className="text-xs text-secondary">
          Showing the first {shown.length} of {rows.length} rows —{" "}
          <a href={url} target="_blank" rel="noopener noreferrer" className="underline">
            download the file
          </a>{" "}
          for the rest.
        </p>
      )}
    </div>
  );
}
