import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "success" | "warning" | "error";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-surface text-secondary border-border",
  success: "bg-success-surface text-success border-success/45",
  warning: "bg-warning-surface text-warning border-warning/45",
  error: "bg-error-surface text-error border-error/45",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 align-middle text-xs font-medium whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
