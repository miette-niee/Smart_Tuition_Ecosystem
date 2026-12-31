import { cn } from "@/lib/cn";

export const tabClasses = (active: boolean) =>
  cn(
    "-mb-px flex min-h-11 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-200 ease-out",
    active
      ? "border-secondary text-primary"
      : "border-transparent text-secondary hover:text-primary",
  );

export function TabCount({
  value,
}: {
  value: number;
  active?: boolean;
}) {
  return (
    <span className="inline-flex min-w-6 items-center justify-center rounded-full border border-border px-2 py-0.5 text-xs font-semibold text-secondary tabular-nums">
      {value.toLocaleString("en-GB")}
    </span>
  );
}
