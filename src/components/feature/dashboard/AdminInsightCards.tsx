import Link from "next/link";
import type { InvoiceStatus } from "@prisma/client";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ViewLink } from "@/components/ui/ViewLink";
import {
  BarChart,
  GroupedBarChart,
  ProgressBar,
  RankedBars,
  RingChart,
  ATTENDANCE_CONCERN_BELOW,
  flagBelow,
  type SegmentTone,
  type Tone,
} from "@/components/ui/Chart";
import { DonutChart, LineChart } from "@/components/ui/TrendCharts";
import { Trend } from "@/components/ui/Trend";
import { WatchList } from "./WatchList";
import type { AdminInsights } from "@/services/queries/dashboard";
import { compactMoney, percentChange, ratePercent } from "@/lib/insights";
import { InsightSection } from "@/components/feature/dashboard/InsightSection";
import { formatDateShort, formatMoney, humanise, monthNameLabel } from "@/lib/format";

const INVOICE_TONES: Record<Exclude<InvoiceStatus, "CANCELLED">, SegmentTone> = {
  PAID: "success",
  PARTIAL: "soft",
  UNPAID: "warning",
  OVERDUE: "error",
};

function HeaderLink({ href, label }: { href: string; label: string }) {
  return (
    <>
      <ViewLink href={href}>{label}</ViewLink>
      <Link href={href} className="hidden sm:block">
        <Button variant="secondary" size="sm">
          {label}
        </Button>
      </Link>
    </>
  );
}

function fillTone(fill: number): Tone {
  if (fill >= 100) return "error";
  if (fill >= 85) return "warning";
  return "neutral";
}

const MIN_CHARTED_MONTHS = 2;

function billedMonths(revenue: AdminInsights["revenue"]) {
  const firstBilled = revenue.findIndex((month) => month.billed > 0);
  const start = firstBilled === -1 ? revenue.length : firstBilled;
  return revenue.slice(Math.min(start, revenue.length - MIN_CHARTED_MONTHS));
}

export function RevenueCard({ insights }: { insights: AdminInsights }) {
  const { thisMonthRevenue: current, lastMonthRevenue: previous } = insights;
  const collectionRate = ratePercent(current.collected, current.billed);

  return (
    <Card>
      <CardHeader
        title="Revenue"
        description="Money collected against what was billed for each month's invoices, over up to six months."
        action={<HeaderLink href="/admin/fees" label="View Fees" />}
      />
      <CardBody className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-secondary">
            This month: <span className="font-medium text-primary">{formatMoney(current.collected)}</span> collected of{" "}
            {formatMoney(current.billed)} billed
            {collectionRate !== null && ` (${collectionRate}%)`}
          </p>
          <p className="text-xs">
            <Trend change={percentChange(current.collected, previous.collected)} suffix="collected vs last month" />
          </p>
        </div>
        <GroupedBarChart
          data={billedMonths(insights.revenue).map((month) => ({
            label: monthNameLabel(month.code),
            values: [month.billed, month.collected],
          }))}
          series={[
            { label: "Billed", tone: "soft" },
            { label: "Collected", tone: "neutral" },
          ]}
          format={compactMoney}
        />
      </CardBody>
    </Card>
  );
}

export function InvoiceMixCard({ insights }: { insights: AdminInsights }) {
  const segments = (Object.keys(INVOICE_TONES) as (keyof typeof INVOICE_TONES)[]).map((status) => {
    const row = insights.invoiceMix.find((mix) => mix.status === status);
    return { status, amount: row?.amount ?? 0, count: row?.count ?? 0 };
  });

  return (
    <Card>
      <CardHeader
        title="Invoice Status"
        description="Every invoice on record that hasn't been cancelled, by value."
        action={<HeaderLink href="/admin/fees" label="View Invoices" />}
      />
      <CardBody className="flex flex-col gap-4">
        <DonutChart
          slices={segments.map((segment) => ({
            label: humanise(segment.status),
            value: segment.amount,
            tone: INVOICE_TONES[segment.status],
            detail: `${segment.count} invoice${segment.count === 1 ? "" : "s"}`,
          }))}
          format={compactMoney}
          centerValue={compactMoney(segments.reduce((sum, segment) => sum + segment.amount, 0))}
          centerLabel="invoiced"
        />
      </CardBody>
    </Card>
  );
}

export function AttendanceTrendCard({ insights }: { insights: AdminInsights }) {
  const change =
    insights.attendanceRecent !== null && insights.attendancePrior !== null
      ? insights.attendanceRecent - insights.attendancePrior
      : null;

  return (
    <Card>
      <CardHeader
        title="Attendance Trend"
        description="Share of marked seats attended each week (present or late), over the last eight weeks. Gaps are weeks with nothing marked."
        action={<HeaderLink href="/admin/reports" label="View Reports" />}
      />
      <CardBody className="flex flex-col gap-4">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-secondary">
          <span>
            Last 4 weeks:{" "}
            <span className="font-medium text-primary">
              {insights.attendanceRecent === null ? "no marked sessions" : `${insights.attendanceRecent}%`}
            </span>
          </span>
          <Trend change={change} unit=" pts" suffix="vs the 4 weeks before" />
        </p>
        <LineChart
          points={insights.attendanceWeeks.map((week) => ({
            label: formatDateShort(week.start),
            value: week.rate,
            detail: `${week.marked} marks`,
            tone: flagBelow(week.rate, ATTENDANCE_CONCERN_BELOW),
          }))}
          max={100}
          format={(value) => `${value}%`}
          threshold={{ value: ATTENDANCE_CONCERN_BELOW, label: `${ATTENDANCE_CONCERN_BELOW}% concern line` }}
        />
      </CardBody>
    </Card>
  );
}

export function ClassFillCard({ insights }: { insights: AdminInsights }) {
  const { classFill } = insights;

  return (
    <Card>
      <CardHeader
        title="Class Capacity"
        description="Active enrolments against each class's seat limit. The fullest classes are listed first."
        action={<HeaderLink href="/admin/classes" label="View Classes" />}
      />
      <CardBody className="flex flex-col gap-4">
        {classFill.total === 0 ? (
          <EmptyState title="No Classes with a Seat Limit" description="Classes and their fill rate appear here." />
        ) : (
          <>
            <div className="flex items-center gap-4">
              <RingChart label="Seats filled" percent={classFill.rate} tone="neutral" className="shrink-0" />
              <p className="text-sm text-secondary">
                {classFill.filled} of {classFill.seats} seats taken across {classFill.total} classes
                {classFill.underHalf > 0 && `, with ${classFill.underHalf} under half full`}.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {classFill.fullest.map((row) => (
                <ProgressBar
                  key={row.id}
                  label={`${row.name} · ${row.gradeLevel}`}
                  percent={row.fill}
                  tone={fillTone(row.fill)}
                  detail={`${row.enrolled} of ${row.capacity} seats${row.fill >= 100 ? " — full" : ""}`}
                />
              ))}
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}

export function StudentsByGradeCard({ insights }: { insights: AdminInsights }) {
  const total = insights.studentsByGrade.reduce((sum, grade) => sum + grade.count, 0);

  return (
    <Card>
      <CardHeader
        title="Students by Grade"
        description="Active student accounts at each grade level."
      />
      <CardBody>
        {total === 0 ? (
          <EmptyState title="No Active Students" description="Students appear here once their accounts are active." />
        ) : (
          <RankedBars
            data={insights.studentsByGrade.map((grade) => ({
              label: grade.label,
              value: grade.count,
              detail: `${ratePercent(grade.count, total)}%`,
            }))}
          />
        )}
      </CardBody>
    </Card>
  );
}

export function EnrolmentsBySubjectCard({ insights }: { insights: AdminInsights }) {
  return (
    <Card>
      <CardHeader
        title="Popular Subjects"
        description="Active enrolments across every grade, for the most popular subjects."
        action={<HeaderLink href="/admin/enrolments" label="View Enrolments" />}
      />
      <CardBody>
        {insights.enrolmentsBySubject.length === 0 ? (
          <EmptyState title="No Enrolments Yet" description="Subjects fill in here as students enrol." />
        ) : (
          <RankedBars data={insights.enrolmentsBySubject} />
        )}
      </CardBody>
    </Card>
  );
}

export function TeachingLoadCard({ insights }: { insights: AdminInsights }) {
  return (
    <Card>
      <CardHeader
        title="Teaching Load This Week"
        description="Scheduled teaching hours per tutor this week, cancelled sessions excluded."
        action={<HeaderLink href="/admin/calendar" label="View Calendar" />}
      />
      <CardBody>
        {insights.tutorHours.length === 0 ? (
          <EmptyState title="Nothing Scheduled" description="Generate this week's sessions to see each tutor's load." />
        ) : (
          <RankedBars data={insights.tutorHours} format={(hours) => `${Math.round(hours * 10) / 10}h`} />
        )}
      </CardBody>
    </Card>
  );
}

export function AttendancePatternsCard({ insights }: { insights: AdminInsights }) {
  const { present, late, absent, excused } = insights.attendanceMix;

  return (
    <Card>
      <CardHeader
        title="Attendance Patterns"
        description="How marked seats split over the last four weeks, and which weekdays attend best over eight."
      />
      <CardBody className="flex flex-col gap-5">
        {present + late + absent + excused === 0 ? (
          <EmptyState title="No Marked Sessions" description="Attendance patterns appear once sessions are marked." />
        ) : (
          <>
            <DonutChart
              slices={[
                { label: "Present", value: present, tone: "success" },
                { label: "Leave", value: excused, tone: "soft" },
                { label: "Late", value: late, tone: "warning" },
                { label: "Absent", value: absent, tone: "error" },
              ]}
              centerValue={`${ratePercent(present + late, present + late + absent + excused) ?? 0}%`}
              centerLabel="attended"
            />
            <InsightSection title="By Weekday">
              <BarChart
                data={insights.attendanceByWeekday.map((day) => ({
                  label: day.label,
                  value: day.rate ?? 0,
                  detail: `${day.marked} marks`,
                  tone: flagBelow(day.rate, ATTENDANCE_CONCERN_BELOW),
                }))}
                max={100}
                unit="%"
              />
            </InsightSection>
          </>
        )}
      </CardBody>
    </Card>
  );
}

export function AtRiskCard({ insights }: { insights: AdminInsights }) {
  return (
    <Card>
      <CardHeader
        title="Students Needing Attention"
        description="Below 75% attendance or a test average under 50%. Lowest attendance first."
        action={<HeaderLink href="/admin/reports" label="View Reports" />}
      />
      <CardBody>
        <WatchList
          items={insights.atRisk.map((student) => ({
            id: student.id,
            name: student.name,
            href: `/admin/students/${student.id}`,
            detail: student.gradeLevel,
            reasons: student.reasons,
          }))}
          total={insights.atRiskTotal}
          emptyTitle="Nobody at Risk"
          emptyDescription="Students with low attendance or test averages appear here."
        />
      </CardBody>
    </Card>
  );
}
