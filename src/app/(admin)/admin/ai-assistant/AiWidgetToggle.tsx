"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { setAiWidgetEnabled } from "@/services/actions/settings";

export function AiWidgetToggle({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const toast = useToast();

  function handleChange(next: boolean) {
    setEnabled(next);
    startTransition(async () => {
      const result = await setAiWidgetEnabled(next);
      if (!result.ok) {
        setEnabled(!next);
        toast(result.error, "error");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-3">
      <Switch checked={enabled} onChange={handleChange} label="Show floating AI button" />
      <div>
        <p className="text-sm font-medium text-primary">Floating AI button</p>
        <p className="text-xs text-secondary">
          {pending
            ? "Saving…"
            : "When on, a chat button appears in the bottom-right corner of every page."}
        </p>
      </div>
    </div>
  );
}
