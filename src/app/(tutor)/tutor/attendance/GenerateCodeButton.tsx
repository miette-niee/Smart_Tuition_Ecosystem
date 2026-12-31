"use client";

import { ActionButton } from "@/components/feature/ActionForm";
import { generateAttendanceCode } from "@/services/actions/attendance";

export function GenerateCodeButton({
  classSessionId,
  code,
}: {
  classSessionId: string;
  code: string | null;
}) {
  return (
    <div className="flex items-center gap-3">
      {code && (
        <span className="rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-base font-semibold tracking-widest text-primary">
          {code}
        </span>
      )}
      <ActionButton
        action={generateAttendanceCode}
        fields={{ classSessionId }}
        label={code ? "Regenerate" : "Generate Code"}
        icon="key"
        variant="secondary"
      />
    </div>
  );
}
