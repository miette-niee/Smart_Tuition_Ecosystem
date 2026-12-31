"use client";

import { useActionState } from "react";
import { MessagesSquare } from "lucide-react";
import { openClassGroupFromClass } from "@/services/actions/classGroups";
import { Button } from "@/components/ui/Button";
import type { ActionResult } from "@/services/actions/result";

export function ClassGroupButton({ courseOfferingId }: { courseOfferingId: string }) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(
    openClassGroupFromClass,
    null,
  );

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="courseOfferingId" value={courseOfferingId} />
      <Button type="submit" variant="secondary" icon={MessagesSquare} disabled={pending}>
        {pending ? "Opening…" : "Class Group"}
      </Button>
      {state && !state.ok && (
        <p className="max-w-xs text-right text-xs text-error">{state.error}</p>
      )}
    </form>
  );
}
