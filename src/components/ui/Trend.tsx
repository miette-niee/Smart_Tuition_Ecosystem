import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import type { RequestStatus } from "@prisma/client";
import { cn } from "@/lib/cn";
import type { RequestMomentum } from "@/lib/insights";

export type GoodWhen = "up" | "down" | "neither";

export interface StatChange {
  change: number | null;
  suffix: string;
  unit?: string;
  goodWhen?: GoodWhen;
  format?: (magnitude: number) => string;
}

function toneOf(change: number, goodWhen: GoodWhen) {
  if (change === 0 || goodWhen === "neither") return "text-secondary";
  return (change > 0) === (goodWhen === "up") ? "text-success" : "text-error";
}

export function Trend({
  change,
  unit = "%",
  goodWhen = "up",
  suffix,
  format = String,
}: {
  change: number | null;
  unit?: string;
  goodWhen?: GoodWhen;
  suffix?: string;
  format?: (magnitude: number) => string;
}) {
  if (change === null) return null;

  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : ArrowRight;
  const sign = change > 0 ? "+" : change < 0 ? "−" : "";

  return (
    <span className="inline-flex flex-wrap items-center gap-x-1">
      <span className={cn("inline-flex items-center gap-0.5 font-medium", toneOf(change, goodWhen))}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {sign}
        {format(Math.abs(change))}
        {unit}
      </span>
      {suffix && <span className="text-secondary">{suffix}</span>}
    </span>
  );
}

export function StatChanges({ changes, className }: { changes: StatChange[]; className?: string }) {
  const shown = changes.filter((item) => item.change !== null);
  if (shown.every((item) => item.change === 0)) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs", className)}>
      {shown.map((item) => (
        <Trend
          key={item.suffix}
          change={item.change}
          unit={item.unit ?? ""}
          goodWhen={item.goodWhen}
          suffix={item.suffix}
          format={item.format}
        />
      ))}
    </div>
  );
}

export function periodChanges(
  momentum: { current: number; previous: number },
  period: "week" | "month",
  options: Omit<StatChange, "change" | "suffix"> = {},
): StatChange[] {
  return [
    { ...options, change: momentum.current, suffix: `this ${period}` },
    { ...options, change: momentum.previous, suffix: `last ${period}` },
  ];
}

const REQUEST_GOOD_WHEN: Record<RequestStatus, GoodWhen> = {
  PENDING: "down",
  APPROVED: "neither",
  REJECTED: "neither",
};

export function requestChanges(momentum: RequestMomentum, status: RequestStatus): StatChange[] {
  return periodChanges(momentum[status], "week", { goodWhen: REQUEST_GOOD_WHEN[status] });
}
