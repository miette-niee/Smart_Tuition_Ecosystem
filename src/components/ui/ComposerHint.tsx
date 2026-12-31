"use client";

import type { KeyboardEvent, RefObject } from "react";

import { cn } from "@/lib/cn";

export function useSubmitOnEnter(
  formRef: RefObject<HTMLFormElement | null>,
  canSubmit: boolean,
): (event: KeyboardEvent<HTMLTextAreaElement>) => void {
  return (event) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!canSubmit) return;
    formRef.current?.requestSubmit();
  };
}

export function ComposerHint({ className }: { className?: string }) {
  return (
    <p className={cn("px-1 text-[11px] text-secondary", className)}>Shift + Enter to next line</p>
  );
}
