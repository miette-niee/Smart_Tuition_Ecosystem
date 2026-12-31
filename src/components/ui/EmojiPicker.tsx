"use client";

import { useState, type RefObject } from "react";
import { Smile } from "lucide-react";
import { cn } from "@/lib/cn";
import { REACTION_EMOJI } from "@/services/reactionEmoji";

export function EmojiPicker({
  value,
  onChange,
  textareaRef,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  function insert(emoji: string) {
    setOpen(false);
    const textarea = textareaRef?.current;
    if (!textarea) {
      onChange(value + emoji);
      return;
    }
    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + emoji + value.slice(end));
    requestAnimationFrame(() => {
      textarea.focus();
      const caret = start + emoji.length;
      textarea.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Insert emoji"
        aria-expanded={open}
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary",
          className,
        )}
      >
        <Smile className="h-4 w-4" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 bottom-full z-10 mb-1 flex gap-0.5 rounded-lg border border-border bg-bg p-1 shadow-sm">
          {REACTION_EMOJI.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => insert(emoji)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-base hover:bg-surface"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
