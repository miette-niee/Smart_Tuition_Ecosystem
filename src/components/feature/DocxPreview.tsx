"use client";

import { useEffect, useRef, useState } from "react";

export function DocxPreview({ url, fileName }: { url: string; fileName: string }) {
  const pageRef = useRef<HTMLDivElement>(null);
  const styleRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let cancelled = false;
    const page = pageRef.current;
    const styleHost = styleRef.current;
    if (!page || !styleHost) return;

    page.innerHTML = "";
    styleHost.innerHTML = "";
    setStatus("loading");

    (async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      const buffer = await response.arrayBuffer();
      if (cancelled) return;
      const { renderAsync } = await import("docx-preview");
      if (cancelled) return;
      await renderAsync(buffer, page, styleHost, {
        inWrapper: false,
        breakPages: true,
      });
      if (!cancelled) setStatus("ready");
    })().catch(() => {
      if (!cancelled) setStatus("failed");
    });

    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div className="max-h-[70vh] overflow-y-auto rounded-lg border border-border bg-white p-3">
      <div ref={styleRef} className="hidden" aria-hidden />
      {status === "loading" && (
        <p className="py-10 text-center text-sm text-secondary">Rendering {fileName}…</p>
      )}
      {status === "failed" && (
        <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-secondary">
          <p>This document couldn&rsquo;t be rendered here.</p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline"
          >
            Download {fileName}
          </a>
        </div>
      )}
      <div ref={pageRef} className={status === "ready" ? "" : "hidden"} />
    </div>
  );
}
