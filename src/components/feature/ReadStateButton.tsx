"use client";

import { Mail, MailOpen } from "lucide-react";

export function ReadStateButton({
  unread,
  onToggle,
}: {
  unread: boolean;
  onToggle: () => void;
}) {
  const label = unread ? "Mark as read" : "Mark as unread";
  const Envelope = unread ? Mail : MailOpen;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
    >
      <Envelope
        key={unread ? "closed" : "open"}
        className="h-4 w-4 animate-envelope-swap motion-reduce:animate-none"
        aria-hidden
      />
    </button>
  );
}
