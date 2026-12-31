import { cn } from "@/lib/cn";

export const tabClasses = (active: boolean) =>
  cn(
    "-mb-px flex min-h-11 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-200 ease-out",
    active
      ? "border-secondary text-primary"
      : "border-transparent text-secondary hover:text-primary",
  );

export type TabCountTone = "neutral" | "warning" | "success" | "error";

const COUNT_TONES: Record<TabCountTone, string> = {
  neutral: "border-border text-secondary",
  warning: "border-warning/40 bg-warning-surface text-warning",
  success: "border-success/40 bg-success-surface text-success",
  error: "border-error/40 bg-error-surface text-error",
};

export function TabCount({
  value,
  tone = "neutral",
  active = false,
}: {
  value: number;
  tone?: TabCountTone;
  active?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-w-6 items-center justify-center rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums",
        active ? COUNT_TONES[tone] : "border-border text-secondary",
      )}
    >
      {value.toLocaleString("en-GB")}
    </span>
  );
}
