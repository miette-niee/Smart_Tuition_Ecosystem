import Link from "next/link";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { InfoHint } from "./InfoHint";
import { StatChanges, type StatChange } from "./Trend";
import { Sparkline } from "./TrendCharts";

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cn(
        "ui-card min-w-0 rounded-lg border border-border bg-(--card-bg,var(--color-bg))",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 rounded-t-lg border-b border-border bg-header px-4 py-3",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <h2 className="min-w-0 text-base text-primary">{title}</h2>
        {description && typeof description === "string" && (
          <InfoHint
            label={`About ${typeof title === "string" ? title : "this"}`}
            text={description}
          />
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn("p-4", className)}>{children}</div>;
}

export type StatTone = "neutral" | "warning" | "success" | "error";

export const STAT_TONES: Record<StatTone, string> = {
  neutral: "text-primary",
  warning: "text-warning",
  success: "text-success",
  error: "text-error",
};

export const STAT_SURFACES: Record<StatTone, string> = {
  neutral: "bg-surface",
  warning: "bg-warning-surface",
  success: "bg-success-surface",
  error: "bg-error-surface",
};

export function StatCard({
  label,
  value,
  insight,
  detail,
  tone = "neutral",
  href,
  changes,
  trend,
}: {
  label: string;
  value: React.ReactNode;
  insight: React.ReactNode;
  detail?: React.ReactNode;
  tone?: StatTone;
  href?: string;
  changes?: StatChange[];
  trend?: (number | null)[];
}) {
  const shown = typeof value === "number" ? formatNumber(value) : value;
  const detailIsPlainText = typeof detail === "string";

  const body = (
    <>
      <div className="flex items-center gap-1">
        <p className="text-sm text-secondary">{label}</p>
        {detail && detailIsPlainText && (
          <InfoHint label={`About ${label}`} text={detail} />
        )}
      </div>
      <p className={cn("mt-1 text-2xl font-bold", STAT_TONES[tone])}>{shown}</p>
      {changes && <StatChanges changes={changes} className="mt-1" />}
      <div className="mt-1 text-xs text-secondary">{insight}</div>
      {detail && !detailIsPlainText && (
        <div className="mt-1 text-xs text-secondary">{detail}</div>
      )}
      {trend && <Sparkline values={trend} tone={tone} className="mt-3 h-8" />}
    </>
  );

  if (!href) return <Card className="p-4">{body}</Card>;

  return (
    <Card className="p-0 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop">
      <Link href={href} className="block h-full p-4">
        {body}
      </Link>
    </Card>
  );
}
