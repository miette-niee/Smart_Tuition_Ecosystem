import { cn } from "@/lib/cn";

export type Tone = "neutral" | "success" | "warning" | "error";

export type SegmentTone = Tone | "caution" | "soft";

const BAR_FILL: Record<SegmentTone, string> = {
  neutral: "bg-success",
  soft: "bg-secondary",
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
  caution: "bg-caution",
};

const TRACK: Record<Tone, string> = {
  neutral: "bg-success-surface",
  success: "bg-surface",
  warning: "bg-surface",
  error: "bg-surface",
};

const TEXT: Record<Tone, string> = {
  neutral: "text-primary",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
};

export function percentTone(percent: number | null): Tone {
  if (percent === null) return "neutral";
  if (percent >= 85) return "success";
  if (percent >= 70) return "warning";
  return "error";
}

export const ATTENDANCE_CONCERN_BELOW = 70;
export const SCORE_CONCERN_BELOW = 50;

export function flagBelow(value: number | null, threshold: number): Tone {
  return value !== null && value < threshold ? "error" : "neutral";
}

function relativeTone(shareOfMax: number): Tone {
  if (shareOfMax >= 67) return "success";
  if (shareOfMax >= 34) return "warning";
  return "error";
}

export function scoreTone(percent: number | null): Tone {
  if (percent === null) return "neutral";
  if (percent >= 75) return "success";
  if (percent >= 50) return "warning";
  return "error";
}

export function ProgressBar({
  label,
  percent,
  detail,
  tone,
  className,
}: {
  label: React.ReactNode;
  percent: number | null;
  detail?: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  const resolved = tone ?? percentTone(percent);
  const width = percent === null ? 0 : Math.max(0, Math.min(100, percent));

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm text-primary">{label}</span>
        <span className={cn("shrink-0 text-sm font-medium", TEXT[resolved])}>
          {percent === null ? "—" : `${percent}%`}
        </span>
      </div>

      <div
        className={cn("h-2 w-full overflow-hidden rounded-md", TRACK[resolved])}
        role="img"
        aria-label={
          percent === null ? "No data" : `${percent} percent`
        }
      >
        <div
          className={cn("h-full rounded-md", BAR_FILL[resolved])}
          style={{ width: `${width}%` }}
        />
      </div>

      {detail && <p className="text-xs text-secondary">{detail}</p>}
    </div>
  );
}

export interface BarDatum {
  label: string;
  value: number;
  display?: string;
  detail?: string;
  tone?: Tone;
}

export function BarChart({
  data,
  max,
  unit = "",
  format,
  band = false,
  dense = false,
  className,
}: {
  data: BarDatum[];
  max?: number;
  unit?: string;
  format?: (value: number) => string;
  band?: boolean;
  dense?: boolean;
  className?: string;
}) {
  const ceiling = max ?? Math.max(...data.map((d) => d.value), 1);
  const formatValue = format ?? ((value: number) => `${value.toLocaleString("en-GB")}${unit}`);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className={cn("flex items-end overflow-x-auto pb-1", dense ? "gap-1" : "gap-1.5 sm:gap-2")}>
        {data.map((datum) => {
          const share = ceiling === 0 ? 0 : (datum.value / ceiling) * 100;
          const tone =
            datum.tone ?? (band ? relativeTone(share) : ("neutral" as Tone));
          const height = Math.max(
            2,
            Math.round((datum.value / ceiling) * 100),
          );
          return (
            <div
              key={datum.label}
              className={cn("flex flex-1 flex-col items-center", dense ? "min-w-5 gap-1" : "min-w-10 gap-2")}
            >
              <span
                className={cn(
                  "font-semibold whitespace-nowrap",
                  dense ? "text-[10px]" : "text-xs sm:text-sm",
                  TEXT[tone],
                )}
              >
                {datum.display ?? formatValue(datum.value)}
              </span>

              <div className="flex h-32 w-full items-end rounded-md bg-surface">
                <div
                  className={cn("w-full rounded-md", BAR_FILL[tone])}
                  style={{ height: `${height}%` }}
                  role="img"
                  aria-label={`${datum.label}: ${datum.display ?? formatValue(datum.value)}`}
                />
              </div>

              <span className={cn("w-full truncate text-center text-secondary", dense ? "text-[10px]" : "text-xs")}>
                {datum.label}
              </span>
              {datum.detail && (
                <span className="w-full truncate text-center text-[11px] text-secondary">
                  {datum.detail}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const RING_STROKE: Record<Tone, string> = {
  neutral: "stroke-success",
  success: "stroke-success",
  warning: "stroke-warning",
  error: "stroke-error",
};

export function RingChart({
  label,
  percent,
  detail,
  tone,
  className,
}: {
  label: React.ReactNode;
  percent: number | null;
  detail?: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  const resolved = tone ?? percentTone(percent);
  const value = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - value / 100);

  return (
    <div className={cn("flex flex-col items-center gap-2 text-center", className)}>
      <svg
        width="80"
        height="80"
        viewBox="0 0 80 80"
        role="img"
        aria-label={percent === null ? "No data" : `${percent} percent`}
      >
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          strokeWidth="8"
          className="stroke-surface"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 40 40)"
          className={RING_STROKE[resolved]}
        />
        <text
          x="40"
          y="40"
          textAnchor="middle"
          dominantBaseline="central"
          className={cn("text-sm font-bold", TEXT[resolved])}
          fill="currentColor"
        >
          {percent === null ? "—" : `${percent}%`}
        </text>
      </svg>
      <span className="max-w-24 truncate text-sm text-primary">{label}</span>
      {detail && <span className="text-xs text-secondary">{detail}</span>}
    </div>
  );
}

export interface SegmentDatum {
  label: string;
  value: number;
  tone: SegmentTone;
}

export function StackedBar({
  data,
  format,
  className,
}: {
  data: SegmentDatum[];
  format: (value: number) => string;
  className?: string;
}) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  if (total <= 0) {
    return (
      <p className={cn("text-sm text-secondary", className)}>
        Nothing to chart yet.
      </p>
    );
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex h-9 w-full overflow-hidden rounded-md bg-surface">
        {data
          .filter((d) => d.value > 0)
          .map((d) => (
            <div
              key={d.label}
              className={BAR_FILL[d.tone]}
              style={{ width: `${(d.value / total) * 100}%` }}
              role="img"
              aria-label={`${d.label}: ${format(d.value)}`}
            />
          ))}
      </div>

      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2">
            <span
              className={cn("h-2.5 w-2.5 shrink-0 rounded-sm", BAR_FILL[d.tone])}
              aria-hidden
            />
            <span className="text-sm text-secondary">{d.label}</span>
            <span className="text-sm font-medium text-primary">
              {format(d.value)}
            </span>
            <span className="text-xs text-secondary">
              {Math.round((d.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface ChartSeries {
  label: string;
  tone: SegmentTone;
}

export interface GroupedDatum {
  label: string;
  values: number[];
}

function Legend({ series }: { series: ChartSeries[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1">
      {series.map((entry) => (
        <li key={entry.label} className="flex items-center gap-2 text-xs text-secondary">
          <span className={cn("h-2.5 w-2.5 shrink-0 rounded-sm", BAR_FILL[entry.tone])} aria-hidden />
          {entry.label}
        </li>
      ))}
    </ul>
  );
}

export function GroupedBarChart({
  data,
  series,
  format,
  className,
}: {
  data: GroupedDatum[];
  series: ChartSeries[];
  format: (value: number) => string;
  className?: string;
}) {
  const ceiling = Math.max(1, ...data.flatMap((datum) => datum.values));

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <Legend series={series} />
      <div className="flex items-end gap-2 overflow-x-auto pb-1 sm:gap-3">
        {data.map((datum) => (
          <div key={datum.label} className="flex min-w-16 flex-1 flex-col items-center gap-2">
            <div className="flex h-36 w-full items-end justify-center gap-0.5 rounded-md bg-surface px-1">
              {datum.values.map((value, index) => (
                <div key={series[index].label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[11px] font-medium whitespace-nowrap text-primary">{format(value)}</span>
                  <div
                    className={cn("w-full rounded-t-md", BAR_FILL[series[index].tone])}
                    style={{ height: `${Math.max(2, Math.round((value / ceiling) * 80))}%` }}
                    role="img"
                    aria-label={`${datum.label}, ${series[index].label}: ${format(value)}`}
                  />
                </div>
              ))}
            </div>
            <span className="w-full truncate text-center text-xs text-secondary">{datum.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface RankedDatum {
  label: string;
  value: number;
  detail?: string;
  tone?: SegmentTone;
}

export function RankedBars({
  data,
  format = (value: number) => value.toLocaleString("en-GB"),
  className,
}: {
  data: RankedDatum[];
  format?: (value: number) => string;
  className?: string;
}) {
  const ceiling = Math.max(1, ...data.map((datum) => datum.value));

  return (
    <ul className={cn("flex flex-col gap-2.5", className)}>
      {data.map((datum) => (
        <li key={datum.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3">
          <span className="min-w-0 truncate text-sm text-primary" title={datum.label}>
            {datum.label}
          </span>
          <span className="h-2.5 w-full overflow-hidden rounded-md bg-success-surface">
            <span
              className={cn("block h-full rounded-md", BAR_FILL[datum.tone ?? "neutral"])}
              style={{ width: `${Math.max(2, (datum.value / ceiling) * 100)}%` }}
              role="img"
              aria-label={`${datum.label}: ${format(datum.value)}`}
            />
          </span>
          <span className="text-right text-sm font-medium whitespace-nowrap text-primary">
            {format(datum.value)}
            {datum.detail && <span className="ml-1 text-xs font-normal text-secondary">{datum.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
