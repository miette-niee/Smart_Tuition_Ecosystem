import { cn } from "@/lib/cn";

export function PageTabBar({
  children,
  "aria-label": ariaLabel,
  className,
}: {
  children: React.ReactNode;
  "aria-label"?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "fixed inset-x-0 bottom-[var(--tabbar-h,0px)] z-40 flex gap-1 overflow-x-auto border-t border-border bg-bg/85 px-2 pb-[var(--page-tabs-pb,env(safe-area-inset-bottom))] backdrop-blur-lg sm:static sm:border-t-0 sm:border-b sm:bg-transparent sm:px-0 sm:pb-0 sm:backdrop-blur-none",
        className,
      )}
    >
      {children}
    </div>
  );
}
