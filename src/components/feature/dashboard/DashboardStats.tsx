import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Card, STAT_SURFACES, STAT_TONES, type StatTone } from "@/components/ui/Card";
import { Sparkline } from "@/components/ui/TrendCharts";
import { StatChanges, type StatChange } from "@/components/ui/Trend";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export interface DashboardStat {
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  tone?: StatTone;
  icon: LucideIcon;
  href?: string;
  trend?: (number | null)[];
  changes?: StatChange[];
}

const HOVER_POP = "transition duration-200 hover:-translate-y-1 hover:border-secondary hover:shadow-lg";

function shown(value: React.ReactNode) {
  return typeof value === "number" ? formatNumber(value) : value;
}

function MobileTile({ stat, wide }: { stat: DashboardStat; wide: boolean }) {
  const tone = stat.tone ?? "neutral";
  const body = (
    <>
      <div className="flex items-center gap-1.5">
        <stat.icon className={cn("h-3.5 w-3.5 shrink-0", STAT_TONES[tone])} aria-hidden />
        <p className="truncate text-xs font-medium text-secondary">{stat.label}</p>
      </div>
      <p className={cn("text-xl font-bold", STAT_TONES[tone])}>{shown(stat.value)}</p>
      {stat.changes && <StatChanges changes={stat.changes} />}
      {stat.detail && <div className="text-xs leading-snug text-secondary">{stat.detail}</div>}
      {stat.trend && <Sparkline values={stat.trend} tone={tone} className="mt-1 h-6" />}
    </>
  );
  const className = cn("flex h-full flex-col gap-1.5 rounded-2xl p-4", STAT_SURFACES[tone], wide && "col-span-2");
  return stat.href ? (
    <Link href={stat.href} className={cn(className, "active:opacity-80")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function DesktopCard({ stat, featured, wide }: { stat: DashboardStat; featured: boolean; wide: boolean }) {
  const tone = stat.tone ?? "neutral";
  const body = (
    <>
      <div className="flex items-center gap-2">
        <stat.icon className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
        <p className="truncate text-sm text-secondary">{stat.label}</p>
      </div>
      <p className={cn("mt-1 truncate font-bold", featured ? "text-3xl" : "text-2xl", STAT_TONES[tone])}>
        {shown(stat.value)}
      </p>
      {stat.changes && <StatChanges changes={stat.changes} className="mt-1" />}
      {stat.detail && <div className="mt-1 text-xs leading-snug text-secondary">{stat.detail}</div>}
      {stat.trend && <Sparkline values={stat.trend} tone={tone} className="mt-3" />}
    </>
  );
  const span = wide ? "lg:col-span-2" : undefined;
  if (!stat.href) return <Card className={cn("h-full p-4", HOVER_POP, span)}>{body}</Card>;
  return (
    <Card className={cn("h-full p-0", HOVER_POP, span)}>
      <Link href={stat.href} className="block h-full p-4">
        {body}
      </Link>
    </Card>
  );
}

function isEdge(index: number, count: number) {
  return count > 4 && count % 2 === 0 && (index === 0 || index === count - 1);
}

export function DashboardStats({ stats }: { stats: DashboardStat[] }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:hidden">
        {stats.map((stat, index) => (
          <MobileTile key={stat.label} stat={stat} wide={isEdge(index, stats.length)} />
        ))}
      </div>
      <div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <DesktopCard
            key={stat.label}
            stat={stat}
            featured={index === 0}
            wide={isEdge(index, stats.length)}
          />
        ))}
      </div>
    </>
  );
}
