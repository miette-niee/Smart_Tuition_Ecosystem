"use client";

import { BellOff } from "lucide-react";
import { StrikeBell } from "@/components/ui/StrikeBell";
import { iconMotion } from "@/components/ui/iconMotion";

const SLASH_DRAW =
  "[&>path:nth-child(3)]:[stroke-dasharray:29] [&>path:nth-child(3)]:animate-slash-draw motion-reduce:[&>path:nth-child(3)]:animate-none";

export function MuteToggleButton({
  muted,
  onToggle,
}: {
  muted: boolean;
  onToggle: () => void;
}) {
  const label = muted ? "Unmute this conversation" : "Mute this conversation";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
    >
      {muted ? (
        <BellOff
          key="muted"
          className={`h-4 w-4 ${SLASH_DRAW}`}
          data-motion={iconMotion(BellOff)}
          aria-hidden
        />
      ) : (
        <StrikeBell
          key="unmuted"
          className="h-4 w-4 animate-envelope-swap motion-reduce:animate-none"
          aria-hidden
        />
      )}
    </button>
  );
}
