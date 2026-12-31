"use client";

import { Clock, Megaphone, Pin } from "lucide-react";
import { cn } from "@/lib/cn";
import { ActionButton } from "./ActionForm";
import {
  markAnnouncementRead,
  setAnnouncementPin,
} from "@/services/actions/announcements";
import { relativeDateTimeLabel } from "@/lib/format";
import type { AnnouncementRow } from "@/services/queries/announcements";

const TONE_BG_FLAT = {
  INFO: "",
  WARNING: "bg-warning-surface",
  URGENT: "bg-error-surface",
} as const;

const TONE_BOX = {
  INFO: "sm:border-border sm:bg-subcard",
  WARNING: "sm:border-warning/40 sm:bg-warning-surface",
  URGENT: "sm:border-error/40 sm:bg-error-surface",
} as const;

const TONE_ICON = {
  INFO: "text-secondary",
  WARNING: "text-warning",
  URGENT: "text-error",
} as const;

function noticeToneClass(notice: AnnouncementRow): string {
  if (!notice.unread) return "opacity-70 sm:border-border";
  return cn(TONE_BG_FLAT[notice.tone], TONE_BOX[notice.tone]);
}

export function NoticeItem({ notice }: { notice: AnnouncementRow }) {
  return (
    <li
      className={cn(
        "border-border px-4 py-4 transition-colors hover:bg-subcard-hover max-sm:border-b max-sm:last:border-b-0 sm:rounded-lg sm:border sm:p-4",
        noticeToneClass(notice),
        notice.pinnedByMe && "sm:border-secondary/50 sm:opacity-100",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <Megaphone
              className={cn(
                "h-4 w-4 shrink-0",
                notice.unread ? TONE_ICON[notice.tone] : "text-secondary",
              )}
              aria-hidden
            />
            {notice.title}
            {notice.isPinned && (
              <Pin
                className="h-3.5 w-3.5 shrink-0 text-secondary"
                aria-label="Pinned by the center"
              />
            )}
          </p>
          <p className="mt-1 text-sm whitespace-pre-line text-secondary">
            {notice.body}
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-secondary">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {relativeDateTimeLabel(notice.createdAt)}
          </p>
        </div>

        <div className="hidden shrink-0 flex-wrap items-center gap-2 sm:flex">
          <ActionButton
            action={setAnnouncementPin}
            fields={{ id: notice.id, pinned: notice.pinnedByMe ? "false" : "true" }}
            label={notice.pinnedByMe ? "Unpin" : "Pin"}
            icon={notice.pinnedByMe ? "unpin" : "pin"}
            variant={notice.pinnedByMe ? "secondary" : "ghost"}
          />
          {notice.unread && (
            <ActionButton
              action={markAnnouncementRead}
              fields={{ id: notice.id }}
              label="Mark Read"
              icon="check"
              variant="secondary"
            />
          )}
        </div>
      </div>
    </li>
  );
}
