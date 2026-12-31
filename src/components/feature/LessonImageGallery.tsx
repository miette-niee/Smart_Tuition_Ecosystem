"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { titleCase } from "@/lib/format";

export interface LessonImage {
  src: string;
  title: string;
  description: string;
}

const NAV_BUTTON_CLASS =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border text-secondary transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:text-primary hover:shadow-pop disabled:pointer-events-none disabled:opacity-30";

export function LessonImageGallery({ images }: { images: unknown }) {
  const items = Array.isArray(images) ? (images as LessonImage[]) : [];
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const selected = selectedIndex === null ? null : items[selectedIndex];
  const canNavigate = items.length > 1;

  function step(offset: number) {
    setSelectedIndex((index) => (index === null ? index : (index + offset + items.length) % items.length));
  }

  useEffect(() => {
    if (selectedIndex === null || items.length < 2) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex, items.length]);

  if (items.length === 0) return null;

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        {items.map((item, index) => (
          <button
            key={item.src}
            type="button"
            onClick={() => setSelectedIndex(index)}
            className="flex h-full flex-col gap-2 rounded-lg border border-border p-3 pb-5 text-left transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
          >
            <div className="relative mx-auto aspect-square w-24 shrink-0 overflow-hidden rounded-md bg-white">
              <Image
                src={item.src}
                alt={item.title}
                fill
                unoptimized={item.src.endsWith(".svg")}
                className="object-contain p-1"
              />
            </div>
            <div className="flex flex-1 flex-col text-center">
              <p className="text-xs font-semibold text-primary">{titleCase(item.title)}</p>
              <p className="mt-2 text-xs leading-snug text-secondary">{item.description}</p>
            </div>
          </button>
        ))}
      </div>

      <Modal
        open={selected !== null}
        onClose={() => setSelectedIndex(null)}
        title={selected ? titleCase(selected.title) : ""}
        centerTitle
        className="h-[min(40rem,90vh)] min-h-[28rem] sm:w-[40rem] sm:max-w-[90vw] sm:min-w-[24rem]"
        bodyClassName="flex-1 items-center justify-between gap-6 px-6 py-6"
        headerClassName="pt-8 pb-2"
        closeButtonClassName="right-6"
      >
        {selected && selectedIndex !== null && (
          <>
            <div className="flex w-full flex-1 items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => step(-1)}
                disabled={!canNavigate}
                aria-label="Previous sign"
                className={NAV_BUTTON_CLASS}
              >
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <div className="relative aspect-square w-full max-w-64 overflow-hidden rounded-md bg-white">
                <Image
                  key={selected.src}
                  src={selected.src}
                  alt={selected.title}
                  fill
                  unoptimized={selected.src.endsWith(".svg")}
                  className="object-contain p-3"
                />
              </div>
              <button
                type="button"
                onClick={() => step(1)}
                disabled={!canNavigate}
                aria-label="Next sign"
                className={NAV_BUTTON_CLASS}
              >
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="flex w-full flex-col items-center gap-3">
              <p className="h-24 w-full overflow-y-auto text-center text-sm leading-relaxed text-secondary">
                {selected.description}
              </p>
              {canNavigate && (
                <p className="text-xs text-secondary tabular-nums">
                  {selectedIndex + 1} / {items.length}
                </p>
              )}
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
