"use client";

import { useState, useTransition } from "react";
import { Clock, Megaphone, Pin, PinOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { NoticeItem } from "./NoticeItem";
import {
  markAnnouncementReadById,
  setAnnouncementPinById,
} from "@/services/actions/announcements";
import { formatDateTime } from "@/lib/format";
import type { AnnouncementRow } from "@/services/queries/announcements";

const TONE_ICON = {
  INFO: "text-secondary",
  WARNING: "text-warning",
  URGENT: "text-error",
} as const;

const TONE_LABEL = {
  INFO: "Information",
  WARNING: "Needs attention",
  URGENT: "Urgent",
} as const;

const TONE_BADGE: Record<AnnouncementRow["tone"], BadgeTone> = {
  INFO: "neutral",
  WARNING: "warning",
  URGENT: "error",
};

export function NoticeListClient({ notices: initial }: { notices: AnnouncementRow[] }) {
  const [notices, setNotices] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const selected = notices.find((notice) => notice.id === selectedId) ?? null;

  function openNotice(notice: AnnouncementRow) {
    setSelectedId(notice.id);
    if (notice.unread) {
      setNotices((prev) =>
        prev.map((n) => (n.id === notice.id ? { ...n, unread: false } : n)),
      );
      startTransition(async () => {
        await markAnnouncementReadById(notice.id);
      });
    }
  }

  function togglePin() {
    if (!selected) return;
    const next = !selected.pinnedByMe;
    setNotices((prev) =>
      prev.map((n) => (n.id === selected.id ? { ...n, pinnedByMe: next } : n)),
    );
    startTransition(async () => {
      await setAnnouncementPinById(selected.id, next);
    });
  }

  if (notices.length === 0) {
    return (
      <EmptyState
        title="No Notices"
        description="Notices posted by the center will show up here."
      />
    );
  }

  return (
    <>
      <ul className="flex flex-col divide-y divide-border sm:hidden">
        {notices.map((notice) => (
          <li key={notice.id}>
            <button
              type="button"
              onClick={() => openNotice(notice)}
              className={cn(
                "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors active:bg-surface",
                !notice.unread && "opacity-50",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-primary">
                  <Megaphone
                    className={cn("h-3.5 w-3.5 shrink-0", TONE_ICON[notice.tone])}
                    aria-hidden
                  />
                  <span className="truncate">{notice.title}</span>
                  {notice.pinnedByMe && (
                    <Pin className="h-3 w-3 shrink-0 text-secondary" aria-hidden />
                  )}
                </p>
                <span className="shrink-0 text-[11px] text-secondary">
                  {formatDateTime(notice.createdAt)}
                </span>
              </div>
              <p className="h-8 overflow-hidden text-xs text-secondary line-clamp-2">
                {notice.body}
              </p>
            </button>
          </li>
        ))}
      </ul>

      <ul className="hidden flex-col gap-3 sm:flex">
        {notices.map((notice) => (
          <NoticeItem key={notice.id} notice={notice} />
        ))}
      </ul>

      <Modal
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        title={selected?.title ?? ""}
        hideCloseButton
        bodyClassName="pt-0"
      >
        {selected && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs text-secondary">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Posted on {formatDateTime(selected.createdAt)}
              </p>
              <Badge tone={TONE_BADGE[selected.tone]}>{TONE_LABEL[selected.tone]}</Badge>
            </div>
            <p className="text-sm whitespace-pre-line text-primary">{selected.body}</p>
            <Button
              type="button"
              variant={selected.pinnedByMe ? "secondary" : "ghost"}
              icon={selected.pinnedByMe ? PinOff : Pin}
              onClick={togglePin}
              className="w-full"
            >
              {selected.pinnedByMe ? "Unpin" : "Pin"}
            </Button>
          </div>
        )}
      </Modal>
    </>
  );
}
