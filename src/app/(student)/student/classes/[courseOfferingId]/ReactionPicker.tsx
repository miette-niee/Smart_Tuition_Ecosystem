"use client";

import { useEffect, useRef, useState } from "react";
import { SmilePlus } from "lucide-react";
import { ActionButton } from "@/components/feature/ActionForm";
import { REACTION_EMOJI } from "@/services/reactionEmoji";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/services/actions/result";

type Action = (
  prev: ActionResult | null,
  formData: FormData,
) => Promise<ActionResult>;

export function ReactionPicker({
  tally,
  myReaction,
  action,
  fields,
}: {
  tally: { emoji: string; count: number }[];
  myReaction: string | null;
  action: Action;
  fields: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative flex flex-wrap items-center gap-1">
      {tally.map(({ emoji, count }) => (
        <ActionButton
          key={emoji}
          action={action}
          fields={{ ...fields, emoji }}
          label={`${emoji} ${count}`}
          variant="ghost"
          size="sm"
          className={cn(
            "h-7 md:h-7 min-w-0 rounded-full px-2 text-xs",
            myReaction === emoji && "bg-surface",
          )}
        />
      ))}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="React"
        aria-expanded={open}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
      >
        <SmilePlus className="h-4 w-4" aria-hidden />
      </button>

      {open && (
        <div
          className={cn(
            "absolute top-full right-0 z-10 mt-1 flex gap-0.5 rounded-lg border border-border bg-bg p-1 shadow-sm",
          )}
        >
          {REACTION_EMOJI.map((emoji) => (
            <ActionButton
              key={emoji}
              action={action}
              fields={{ ...fields, emoji }}
              label={emoji}
              variant="ghost"
              size="sm"
              className={cn(
                "h-8 md:h-8 w-8 min-w-0 rounded-full p-0 text-base",
                myReaction === emoji && "bg-surface",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
