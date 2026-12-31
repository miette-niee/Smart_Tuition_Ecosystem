"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { setHighlightColor } from "@/services/actions/settings";
import {
  HIGHLIGHT_HUES,
  HIGHLIGHT_SHADES,
  HIGHLIGHT_INK,
  highlightHex,
  type HighlightKey,
} from "@/lib/highlight";
import { cn } from "@/lib/cn";

function applyHighlight(key: HighlightKey) {
  document.documentElement.style.setProperty("--highlight", highlightHex(key));
}

export function HighlightPicker({ initial }: { initial: HighlightKey }) {
  const [selected, setSelected] = useState<HighlightKey>(initial);
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");
  const [, startTransition] = useTransition();

  function choose(key: HighlightKey) {
    const previous = selected;
    setSelected(key);
    setStatus("idle");
    applyHighlight(key);
    startTransition(async () => {
      const result = await setHighlightColor(key);
      if (result.ok) {
        setStatus("saved");
      } else {
        setSelected(previous);
        applyHighlight(previous);
        setStatus("failed");
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {HIGHLIGHT_SHADES.map((shade) => (
        <div key={shade} className="flex flex-col gap-2">
          <p className="text-sm font-medium text-primary capitalize">{shade}</p>
          <div className="flex flex-wrap gap-3">
            {HIGHLIGHT_HUES.map((hue) => {
              const key: HighlightKey = `${hue}-${shade}`;
              const active = key === selected;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => choose(key)}
                  aria-label={`${shade} ${hue}`}
                  aria-pressed={active}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full border-2 transition hover:scale-110",
                      active ? "border-secondary" : "border-border",
                    )}
                    style={{ backgroundColor: highlightHex(key) }}
                  >
                    {active && <Check className="h-4 w-4" style={{ color: HIGHLIGHT_INK }} aria-hidden />}
                  </span>
                  <span className="text-xs text-secondary capitalize">{hue}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="rounded-lg border border-border bg-surface p-4">
        <p className="text-xs font-medium tracking-wide text-secondary uppercase">Preview</p>
        <p className="mt-2 text-sm text-primary">
          Select any text on the page and it will look{" "}
          <span className="rounded-sm px-1" style={{ backgroundColor: highlightHex(selected), color: HIGHLIGHT_INK }}>
            like this
          </span>
          .
        </p>
      </div>

      {status === "saved" && <p className="text-xs text-success">Saved. Your highlight colour follows you on every page.</p>}
      {status === "failed" && <p className="text-xs text-error">Couldn&apos;t save that colour. Try again.</p>}
    </div>
  );
}
