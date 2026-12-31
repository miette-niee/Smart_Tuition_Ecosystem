"use client";

import { useEffect, useRef } from "react";

export function DocxThumbnail({ buffer }: { buffer: ArrayBuffer }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const styleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const wrap = wrapRef.current;
    const page = pageRef.current;
    const styleHost = styleRef.current;
    if (!wrap || !page || !styleHost) return;

    page.innerHTML = "";
    styleHost.innerHTML = "";
    page.style.visibility = "hidden";

    import("docx-preview")
      .then(({ renderAsync }) =>
        renderAsync(buffer.slice(0), page, styleHost, {
          inWrapper: false,
          breakPages: false,
          ignoreHeight: true,
          renderHeaders: false,
          renderFooters: false,
          renderFootnotes: false,
          renderEndnotes: false,
        }),
      )
      .then(() => {
        if (cancelled) return;
        const rendered = page.firstElementChild as HTMLElement | null;
        const width = rendered?.offsetWidth;
        if (rendered && width) {
          const scale = wrap.offsetWidth / width;
          page.style.transformOrigin = "top left";
          page.style.transform = `scale(${scale})`;
          page.style.width = `${width}px`;
        }
        page.style.visibility = "visible";
      })
      .catch(() => {
      });

    return () => {
      cancelled = true;
    };
  }, [buffer]);

  return (
    <div ref={wrapRef} className="pointer-events-none absolute inset-0 overflow-hidden bg-bg">
      <div ref={styleRef} className="hidden" aria-hidden />
      <div ref={pageRef} aria-hidden />
    </div>
  );
}
