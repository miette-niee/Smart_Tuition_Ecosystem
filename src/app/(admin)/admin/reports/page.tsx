import Link from "next/link";
import { Role } from "@prisma/client";
import { GraduationCap } from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import { AT_RISK_SHOWN, getReports, listGradeLevelOptions } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, type Column } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  BarChart,
  ProgressBar,
  StackedBar,
  percentTone,
  scoreTone,
  type SegmentTone,
} from "@/components/ui/Chart";
import { GradeLevelFilter } from "./GradeLevelFilter";
import { formatMoney, humanise } from "@/lib/format";
import { pointChange } from "@/lib/insights";
import { plural, shareOf } from "@/lib/statInsights";

type AtRisk = Awaited<ReturnType<typeof getReports>>["atRisk"][number];

function collectionTone(rate: number | null): "neutral" | "success" | "warning" | "error" {
  if (rate === null) return "neutral";
  if (rate >= 85) return "success";
  if (rate >= 50) return "warning";
  return "error";
}

const REVENUE_TONE: Record<string, SegmentTone> = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "caution",
  OVERDUE: "error",
  CANCELLED: "neutral",
};

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ grade?: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { grade } = await searchParams;
  const [{ weeks, revenue, atRisk, atRiskTotal, atRiskLowAttendance }, gradeLevels] = await Promise.all([
    getReports(grade),
    listGradeLevelOptions(),
  ]);
  const activeGradeLabel = gradeLevels.find((g) => g.code === grade)?.label;

  const collected = revenue
    .filter((row) => row.status === "PAID")
    .reduce((sum, row) => sum + row.amount, 0);
  const billed = revenue.reduce((sum, row) => sum + row.amount, 0);
  const collectionRate =
    billed === 0 ? null : Math.round((collected / billed) * 100);

  const averageAttendance =
    weeks.length === 0
      ? null
      : Math.round(
          weeks.reduce((sum, week) => sum + week.percent, 0) / weeks.length,
        );

  const columns: Column<AtRisk>[] = [
    {
      key: "name",
      header: "Student",
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/admin/students/${row.id}`}
            className="truncate font-medium text-primary hover:underline"
          >
            {row.name}
          </Link>
          {!grade && (
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-secondary">
              <GraduationCap className="mt-px h-3 w-3 shrink-0" aria-hidden />
              {row.gradeLevel}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      className: "w-56",
      render: (row) => (
        <ProgressBar label="" percent={row.rate} tone={percentTone(row.rate)} />
      ),
    },
    {
      key: "average",
      header: "Test Average",
      className: "w-56",
      render: (row) => (
        <ProgressBar
          label=""
          percent={row.average}
          tone={scoreTone(row.average)}
        />
      ),
    },
    {
      key: "why",
      header: "Flagged For",
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1 md:justify-start">
          {row.reasons.map((reason) => (
            <Badge key={reason} tone="warning">
              {reason}
            </Badge>
          ))}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Reports"
        description={
          activeGradeLabel
            ? `Showing ${activeGradeLabel} only. Attendance trend over the last four weeks, revenue by status, and students who need attention.`
            : "Attendance trend over the last four weeks, revenue by status, and students who need attention."
        }
      />

      <GradeLevelFilter options={gradeLevels} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Average Attendance"
          value={averageAttendance === null ? "—" : `${averageAttendance}%`}
          insight={`Across ${plural(weeks.length, "week")}`}
          tone={percentTone(averageAttendance)}
          trend={weeks.map((week) => week.percent)}
          changes={[
            {
              change: pointChange(weeks.at(-1)?.percent ?? null, weeks.at(-2)?.percent ?? null),
              unit: " pts",
              suffix: "latest week vs the one before",
            },
          ]}
        />
        <StatCard
          label="Billed"
          value={formatMoney(billed)}
          insight={`${formatMoney(billed - collected)} not yet collected`}
          tone={collectionTone(collectionRate)}
        />
        <StatCard
          label="Collected"
          value={formatMoney(collected)}
          insight={shareOf(collected, billed, "billed fees")}
          tone={collectionTone(collectionRate)}
        />
        <StatCard
          label="At Risk"
          value={atRiskTotal}
          tone={atRiskTotal > 0 ? "error" : "success"}
          insight={
            atRiskTotal > 0
              ? `${plural(atRiskLowAttendance, "student")} below 75% attendance`
              : "All on track"
          }
          detail="Below 75% attendance or a 50% test average"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Attendance Trend"
            description="Present or late, by week, across the whole center. Green ≥85%, amber ≥70%, red below."
          />
          <CardBody>
            {weeks.length === 0 ? (
              <EmptyState
                title="No Attendance Marked Yet"
                description="The trend appears once tutors start marking rosters."
              />
            ) : (
              <BarChart
                max={100}
                unit="%"
                data={weeks.map((week) => ({
                  label: week.label,
                  value: week.percent,
                  detail: `${week.total} marks`,
                  tone: percentTone(week.percent),
                }))}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Revenue by Status"
            description="Share of everything invoiced this term."
          />
          <CardBody className="flex flex-col gap-5">
            <StackedBar
              format={formatMoney}
              data={revenue.map((row) => ({
                label: humanise(row.status),
                value: row.amount,
                tone: REVENUE_TONE[row.status] ?? "neutral",
              }))}
            />

            <ProgressBar
              label="Collection Rate"
              percent={collectionRate}
              detail={`${formatMoney(collected)} of ${formatMoney(billed)} collected`}
              tone={percentTone(collectionRate)}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="At-Risk Students"
          description={
            atRiskTotal > AT_RISK_SHOWN
              ? `Below 75% attendance or below a 50% test average. ${atRiskTotal} students are flagged — the ${AT_RISK_SHOWN} with the lowest attendance are shown here.`
              : "Below 75% attendance or below a 50% test average."
          }
        />
        <CardBody>
          <Table
            columns={columns}
            rows={atRisk}
            rowKey={(row) => row.id}
            caption="At-risk students"
            empty={
              <EmptyState
                title="Nobody Flagged"
                description="No student is currently below the attendance or grade thresholds."
              />
            }
          />
        </CardBody>
      </Card>
    </>
  );
}
