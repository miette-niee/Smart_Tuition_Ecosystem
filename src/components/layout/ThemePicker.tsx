"use client";

import { useState, useTransition } from "react";
import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { setTheme } from "@/services/actions/settings";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/cn";

const OPTIONS: { value: Theme; label: string; description: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", description: "White pages, dark text.", icon: Sun },
  { value: "dark", label: "Dark", description: "Dark pages, light text. Easier at night.", icon: Moon },
  { value: "system", label: "System", description: "Follow your device's setting.", icon: Monitor },
];

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function ThemePicker({ initial }: { initial: Theme }) {
  const [selected, setSelected] = useState<Theme>(initial);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();

  function choose(theme: Theme) {
    const previous = selected;
    setSelected(theme);
    setFailed(false);
    applyTheme(theme);
    startTransition(async () => {
      const result = await setTheme(theme);
      if (!result.ok) {
        setSelected(previous);
        applyTheme(previous);
        setFailed(true);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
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
      {failed && <p className="text-xs text-error">Couldn&apos;t save that theme. Try again.</p>}
    </div>
  );
}
