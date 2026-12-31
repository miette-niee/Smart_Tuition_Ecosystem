import { cn } from "@/lib/cn";
import type { SegmentTone } from "./Chart";

const STROKE: Record<SegmentTone, string> = {
  neutral: "stroke-success",
  success: "stroke-success",
  warning: "stroke-warning",
  caution: "stroke-caution",
  error: "stroke-error",
  soft: "stroke-secondary",
};

const AREA: Record<SegmentTone, string> = {
  neutral: "fill-success/10",
  success: "fill-success/10",
  warning: "fill-warning/10",
  caution: "fill-caution/10",
  error: "fill-error/10",
  soft: "fill-secondary/10",
};

const DOT: Record<SegmentTone, string> = {
  neutral: "bg-success",
  success: "bg-success",
  warning: "bg-warning",
  caution: "bg-caution",
  error: "bg-error",
  soft: "bg-secondary",
};

export interface LinePoint {
  label: string;
  value: number | null;
  detail?: string;
  tone?: SegmentTone;
}

type Coordinate = [number, number];

function anchorFor(x: number): string {
  if (x > 66) return "right-0";
  if (x < 34) return "left-0";
  return "left-1/2 -translate-x-1/2";
}

function niceCeiling(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= value) ?? 10;
  return step * magnitude;
}

function segmentsOf(coordinates: (Coordinate | null)[]): Coordinate[][] {
  const segments: Coordinate[][] = [];
  let current: Coordinate[] = [];
  for (const coordinate of coordinates) {
    if (coordinate) {
      current.push(coordinate);
    } else if (current.length > 0) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

function linePath(segment: Coordinate[]): string {
  return segment.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x},${y}`).join(" ");
}

function areaPath(segment: Coordinate[]): string {
  const first = segment[0];
  const last = segment[segment.length - 1];
  return `M${first[0]},100 ${segment.map(([x, y]) => `L${x},${y}`).join(" ")} L${last[0]},100 Z`;
}

export function LineChart({
  points,
  max,
  format = (value: number) => value.toLocaleString("en-GB"),
  threshold,
  tone = "neutral",
  className,
}: {
  points: LinePoint[];
  max?: number;
  format?: (value: number) => string;
  threshold?: { value: number; label: string };
  tone?: SegmentTone;
  className?: string;
}) {
  const values = points.flatMap((point) => (point.value === null ? [] : [point.value]));
  if (values.length === 0) {
    return <p className={cn("text-sm text-secondary", className)}>Nothing to chart yet.</p>;
  }

  const ceiling = max ?? niceCeiling(Math.max(...values, threshold?.value ?? 0));
  const xOf = (index: number) => (points.length === 1 ? 50 : (index / (points.length - 1)) * 100);
  const yOf = (value: number) => 100 - Math.min(100, Math.max(0, (value / ceiling) * 100));
  const coordinates = points.map((point, index): Coordinate | null =>
    point.value === null ? null : [xOf(index), yOf(point.value)],
  );
  const segments = segmentsOf(coordinates);
  const lastIndex = points.findLastIndex((point) => point.value !== null);

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {threshold && (
        <p className="flex items-center justify-end gap-1.5 text-[11px] font-medium text-error">
          <span className="w-4 border-t border-dashed border-error/70" aria-hidden />
          {threshold.label}
        </p>
      )}
      <div className="relative h-44 w-full">
        {[1, 0.5, 0].map((share) => (
          <div
            key={share}
            className="absolute right-3 left-10 border-t border-border"
            style={{ top: `calc(1rem + (100% - 1.5rem) * ${1 - share})` }}
          >
            <span className="absolute -top-2 -left-10 w-8 text-right text-[10px] text-secondary">
              {format(Math.round(ceiling * share * 10) / 10)}
            </span>
          </div>
        ))}

        <div className="absolute top-4 right-3 bottom-2 left-10">
          {threshold && (
            <div
              className="absolute inset-x-0 border-t border-dashed border-error/70"
              style={{ top: `${yOf(threshold.value)}%` }}
            />
          )}

          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            {segments.map((segment, index) => (
              <path key={`area-${index}`} d={areaPath(segment)} className={AREA[tone]} />
            ))}
            {segments.map((segment, index) => (
              <path
                key={`line-${index}`}
                d={linePath(segment)}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className={STROKE[tone]}
              />
            ))}
          </svg>

          {points.map((point, index) =>
            point.value === null ? null : (
              <div
                key={`${point.label}-${index}`}
                className="group absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                style={{ left: `${xOf(index)}%`, top: `${yOf(point.value)}%` }}
                role="img"
                aria-label={`${point.label}: ${format(point.value)}${point.detail ? `, ${point.detail}` : ""}`}
              >
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full ring-2 ring-bg transition-transform group-hover:scale-150",
                    DOT[point.tone ?? tone],
                  )}
                />
                {index === lastIndex && (
                  <span
                    className={cn(
                      "absolute bottom-full text-[11px] font-semibold whitespace-nowrap text-primary group-hover:opacity-0",
                      anchorFor(xOf(index)),
                    )}
                  >
                    {format(point.value)}
                  </span>
                )}
                <span
                  className={cn(
                    "pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md border border-border bg-bg px-2 py-1 text-[11px] whitespace-nowrap text-primary shadow-lg group-hover:block",
                    anchorFor(xOf(index)),
                  )}
                >
                  {point.label}: <span className="font-semibold">{format(point.value)}</span>
                  {point.detail && <span className="block text-[10px] text-secondary">{point.detail}</span>}
                </span>
              </div>
            ),
          )}
        </div>
      </div>

      <div className="relative mr-3 ml-10 h-4">
        {points.map((point, index) => (
          <span
            key={`${point.label}-${index}`}
            className={cn(
              "absolute top-0 text-[10px] whitespace-nowrap text-secondary",
              index === 0 ? "left-0" : index === points.length - 1 ? "right-0" : "-translate-x-1/2",
            )}
            style={index === 0 || index === points.length - 1 ? undefined : { left: `${xOf(index)}%` }}
          >
            {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  tone: SegmentTone;
  detail?: string;
}

const DONUT_RADIUS = 40;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
const SLICE_GAP = 1.5;

export function DonutChart({
  slices,
  format = (value: number) => value.toLocaleString("en-GB"),
  centerValue,
  centerLabel,
  className,
}: {
  slices: DonutSlice[];
  format?: (value: number) => string;
  centerValue: string;
  centerLabel: string;
  className?: string;
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  if (total <= 0) {
    return <p className={cn("text-sm text-secondary", className)}>Nothing to chart yet.</p>;
  }

  const visible = slices.filter((slice) => slice.value > 0);
  const gap = visible.length > 1 ? SLICE_GAP : 0;
  const lengths = visible.map((slice) => (slice.value / total) * DONUT_CIRCUMFERENCE);
  const offsets = lengths.map((_, index) => lengths.slice(0, index).reduce((sum, length) => sum + length, 0));

  return (
    <div className={cn("flex flex-wrap items-center gap-6", className)}>
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90 overflow-visible">
          <circle cx="50" cy="50" r={DONUT_RADIUS} fill="none" strokeWidth={14} className="stroke-surface" />
          {visible.map((slice, index) => (
              <circle
                key={slice.label}
                cx="50"
                cy="50"
                r={DONUT_RADIUS}
                fill="none"
                strokeWidth={14}
                strokeDasharray={`${Math.max(0.01, lengths[index] - gap)} ${DONUT_CIRCUMFERENCE}`}
                strokeDashoffset={-offsets[index]}
                className={cn("cursor-default transition-[stroke-width] duration-200 hover:[stroke-width:19]", STROKE[slice.tone])}
              >
                <title>{`${slice.label}: ${format(slice.value)} (${Math.round((slice.value / total) * 100)}%)`}</title>
              </circle>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-bold text-primary">{centerValue}</span>
          <span className="text-[11px] text-secondary">{centerLabel}</span>
        </div>
      </div>

      <ul className="flex min-w-40 flex-1 flex-col gap-2">
        {slices.map((slice) => (
          <li key={slice.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-sm", DOT[slice.tone])} aria-hidden />
              <span className="truncate text-secondary">{slice.label}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="font-medium text-primary">{format(slice.value)}</span>
              <span className="ml-1.5 text-xs text-secondary">{Math.round((slice.value / total) * 100)}%</span>
              {slice.detail && <span className="block text-[11px] text-secondary">{slice.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Sparkline({
  values,
  tone = "neutral",
  className,
}: {
  values: (number | null)[];
  tone?: SegmentTone;
  className?: string;
}) {
  const present = values.flatMap((value) => (value === null ? [] : [value]));
  if (present.length < 2) return null;

  const low = Math.min(...present);
  const high = Math.max(...present);
  const span = high - low || 1;
  const coordinates = values.map((value, index): Coordinate | null =>
    value === null ? null : [(index / (values.length - 1)) * 100, 90 - ((value - low) / span) * 80],
  );
  const segments = segmentsOf(coordinates);

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={cn("h-8 w-full overflow-visible", className)} aria-hidden>
      {segments.map((segment, index) => (
        <path key={`area-${index}`} d={areaPath(segment)} className={AREA[tone]} />
      ))}
      {segments.map((segment, index) => (
        <path
          key={`line-${index}`}
          d={linePath(segment)}
          fill="none"
          strokeWidth={1.75}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className={STROKE[tone]}
        />
      ))}
    </svg>
  );
}
