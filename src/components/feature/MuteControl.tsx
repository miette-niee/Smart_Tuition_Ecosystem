"use client";

import { useState } from "react";
import { Ban, MicOff } from "lucide-react";
import { ActionForm, ActionButton } from "@/components/feature/ActionForm";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { muteStudentGlobally, muteStudentByTutor, unmuteStudent } from "@/services/actions/muteStudent";

const DURATION_OPTIONS = [
  { value: "1h", label: "1 hour" },
  { value: "1d", label: "1 day" },
  { value: "3d", label: "3 days" },
  { value: "1w", label: "1 week" },
  { value: "perma", label: "Permanently" },
];

export interface MuteInfo {
  id: string;
  label: string;
  expiresLabel: string;
}

export function MuteControl({
  studentUserId,
  variant,
  myMute,
  otherMutes,
}: {
  studentUserId: string;
  variant: "admin" | "tutor";
  myMute: MuteInfo | null;
  otherMutes: MuteInfo[];
}) {
  const [duration, setDuration] = useState("1d");
  const muteAction = variant === "admin" ? muteStudentGlobally : muteStudentByTutor;

  return (
    <div className="flex flex-col gap-3">
      {otherMutes.map((mute) => (
        <div key={mute.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
          <div className="flex items-center gap-2 text-sm text-primary">
            <MicOff className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
            {mute.label}
          </div>
          <Badge tone="neutral">{mute.expiresLabel}</Badge>
        </div>
      ))}

      {myMute ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
          <div className="flex items-center gap-2 text-sm text-primary">
            <MicOff className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
            {myMute.label}
            <Badge tone="neutral">{myMute.expiresLabel}</Badge>
          </div>
          <ActionButton
            action={unmuteStudent}
            fields={{ muteId: myMute.id }}
            label="Unmute"
            variant="secondary"
            size="sm"
          />
        </div>
      ) : (
        <ActionForm
          action={muteAction}
          submitLabel="Mute"
          submitVariant="danger"
          submitIcon={Ban}
        >
          <input type="hidden" name="studentUserId" value={studentUserId} />
          <input type="hidden" name="duration" value={duration} />
          <Select
            label="Duration"
            options={DURATION_OPTIONS}
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          />
        </ActionForm>
      )}
    </div>
  );
}
