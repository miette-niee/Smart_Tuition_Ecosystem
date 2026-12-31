"use client";

import { useState, useTransition } from "react";
import { Check, Layers, Square, type LucideIcon } from "lucide-react";
import { setUiStyle } from "@/services/actions/settings";
import type { UiStyle } from "@/lib/uiStyle";
import { cn } from "@/lib/cn";

const OPTIONS: { value: UiStyle; label: string; description: string; icon: LucideIcon }[] = [
  { value: "flat", label: "Flat", description: "Clean cards with thin borders.", icon: Square },
  { value: "soft", label: "Soft", description: "Neumorphic: cards float on soft shadows.", icon: Layers },
];

function applyStyle(style: UiStyle) {
  document.documentElement.dataset.style = style;
}

export function StylePicker({ initial }: { initial: UiStyle }) {
  const [selected, setSelected] = useState<UiStyle>(initial);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();

  function choose(style: UiStyle) {
    const previous = selected;
    setSelected(style);
    setFailed(false);
    applyStyle(style);
    startTransition(async () => {
      const result = await setUiStyle(style);
      if (!result.ok) {
        setSelected(previous);
        applyStyle(previous);
        setFailed(true);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((option) => {
          const active = option.value === selected;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => choose(option.value)}
              aria-pressed={active}
              className={cn(
                "flex items-start gap-3 rounded-lg border bg-raised p-3 text-left transition hover:-translate-y-0.5 hover:border-secondary hover:shadow-pop",
                active ? "border-secondary" : "border-border",
              )}
            >
              <option.icon className="mt-0.5 h-5 w-5 shrink-0 text-secondary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-primary">{option.label}</span>
                <span className="block text-xs text-secondary">{option.description}</span>
              </span>
              {active && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />}
            </button>
          );
        })}
      </div>
      {failed && <p className="text-xs text-error">Couldn&apos;t save that style. Try again.</p>}
    </div>
  );
}
