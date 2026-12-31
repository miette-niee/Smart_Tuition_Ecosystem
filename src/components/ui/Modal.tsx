"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  children,
  className,
  bodyClassName,
  headerClassName,
  closeButtonClassName,
  centerTitle = false,
  hideCloseButton = false,
  placement = "center",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
  closeButtonClassName?: string;
  centerTitle?: boolean;
  hideCloseButton?: boolean;
  placement?: "center" | "right";
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center bg-primary/30 p-0 backdrop-blur-[2px] sm:bg-primary/20 sm:backdrop-blur-none",
        placement === "right" ? "sm:items-stretch sm:justify-end" : "sm:items-center sm:p-4",
      )}
    >
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={onClose}
        tabIndex={-1}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[90vh] w-full origin-bottom animate-sheet-in flex-col rounded-t-2xl border border-border bg-bg pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgba(0,0,0,0.1)] sm:max-w-lg sm:animate-none sm:rounded-lg sm:pb-0 sm:shadow-[0_1px_3px_rgba(0,0,0,0.06)]",
          placement === "right" &&
            "sm:h-full sm:max-h-none sm:max-w-md sm:animate-drawer-in-right sm:rounded-none sm:border-y-0 sm:border-r-0 sm:shadow-lg",
          className,
        )}
      >
        <div aria-hidden className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-border sm:hidden" />
        <div
          className={cn(
            "flex gap-4 px-5 py-4",
            centerTitle ? "relative items-center justify-center" : "items-start justify-between",
            headerClassName,
          )}
        >
          <div className={cn("min-w-0", centerTitle && "text-center")}>
            <h2 className="text-lg font-semibold text-primary">{title}</h2>
            {description && (
              <p className="mt-2 text-sm text-secondary">{description}</p>
            )}
          </div>
          {!hideCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={cn(
                "rounded-md p-2 text-secondary hover:text-error",
                centerTitle ? "absolute top-1/2 right-2 -translate-y-1/2" : "-mr-1",
                closeButtonClassName,
              )}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        {children && (
          <div className={cn("flex flex-col gap-4 overflow-y-auto p-5", bodyClassName)}>
            {children}
          </div>
        )}

        {footer && (
          <div className="flex justify-end gap-2 px-5 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
