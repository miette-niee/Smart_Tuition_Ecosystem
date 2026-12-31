"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { useToast } from "./Toast";

export function CopyField({ label, value, className }: { label: string; value: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  async function handleCopy() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = value;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopied(true);
      toast(`${label} copied.`, "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Could not copy — select and copy the text manually.", "error");
    }
  }

  return (
    <div className={cn("flex items-center justify-between gap-3 rounded-md border border-border bg-bg px-3 py-2", className)}>
      <div className="min-w-0">
        <p className="text-xs text-secondary">{label}</p>
        <p className="truncate text-sm font-medium text-primary">{value}</p>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copy ${label}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-secondary hover:bg-surface hover:text-primary"
      >
        {copied ? <Check className="h-4 w-4 text-success" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      </button>
    </div>
  );
}
