import Link from "next/link";
import { Users } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  ATTENDANCE_CONCERN_BELOW,
  BarChart,
  ProgressBar,
  SCORE_CONCERN_BELOW,
  flagBelow,
  percentTone,
  scoreTone,
  type Tone,
} from "@/components/ui/Chart";
import { LineChart } from "@/components/ui/TrendCharts";
import { WatchList } from "./WatchList";
import type { TutorInsights } from "@/services/queries/dashboard";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/cn";

const METRIC_TEXT: Record<Tone, string> = {
  neutral: "text-primary",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
};

function Metric({ label, value, tone }: { label: string; value: number | null; tone: Tone }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-secondary">{label}</span>
      <span className={cn("text-sm font-semibold", METRIC_TEXT[value === null ? "neutral" : tone])}>
        {value === null ? "—" : `${value}%`}
      </span>
    </div>
  );
}

export function ClassHealthCard({ classes }: { classes: TutorInsights["classes"] }) {
  return (
    <Card>
      <CardHeader
        title="Class Health"
        description="Attendance and homework cover the last 30 days; quiz average covers the last 90."
      />
      <CardBody>
        {classes.length === 0 ? (
          <EmptyState title="No Classes Yet" description="Your classes and how they're doing appear here." />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {classes.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/tutor/classes/${row.id}`}
                  className="flex h-full flex-col gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-primary">{row.name}</p>
                      <p className="truncate text-xs text-secondary">{row.gradeLevel}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-secondary">
                      <Users className="h-3.5 w-3.5" aria-hidden />
                      {row.students}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Metric label="Attendance" value={row.attendanceRate} tone={percentTone(row.attendanceRate)} />
                    <Metric label="Quiz avg" value={row.quizAverage} tone={scoreTone(row.quizAverage)} />
                    <Metric label="Homework in" value={row.homeworkRate} tone={percentTone(row.homeworkRate)} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

export function TutorWatchListCard({ insights }: { insights: TutorInsights }) {
  return (
    <Card>
      <CardHeader
        title="Students to Watch"
        description="Below 75% attendance over the last 30 days (at least 3 marked sessions), or below 50% on quizzes over the last 90."
      />
      <CardBody>
        <WatchList
          items={insights.watchList.map((row) => ({
            id: row.studentId,
            name: row.name,
            href: `/tutor/students/${row.studentId}`,
            reasons: row.reasons,
          }))}
          total={insights.watchTotal}
          emptyTitle="Everyone's on Track"
          emptyDescription="Students slipping on attendance or quiz scores appear here."
        />
      </CardBody>
    </Card>
  );
}

export function HomeworkTurnInCard({ homework }: { homework: TutorInsights["recentHomework"] }) {
  return (
    <Card>
      <CardHeader
        title="Homework Turned In"
        description="Homework that fell due in the last 30 days, against the students enrolled in that class."
      />
      <CardBody>
        {homework.length === 0 ? (
          <EmptyState title="Nothing Due Recently" description="Homework you set appears here once its due date passes." />
        ) : (
          <ul className="flex flex-col gap-2">
            {homework.map((item) => {
              const percent = item.expected === 0 ? null : Math.round((item.submitted / item.expected) * 100);
              return (
                <li key={item.id}>
                  <Link
                    href={`/tutor/homework/${item.id}`}
                    className="block rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <ProgressBar
                      label={item.title}
                      percent={percent}
                      detail={`${item.subject} · due ${formatDateShort(item.dueDate)} · ${item.submitted} of ${item.expected} handed in`}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

export function TutorAttendanceTrendCard({ weeks }: { weeks: TutorInsights["attendanceWeeks"] }) {
  const marked = weeks.some((week) => week.marked > 0);

  return (
    <Card>
      <CardHeader
        title="Attendance Trend"
        description="Share of marked seats attended each week across all your classes, over the last six weeks."
      />
      <CardBody>
        {!marked ? (
          <EmptyState title="No Marked Sessions" description="Weekly attendance appears once you mark sessions." />
        ) : (
          <LineChart
            points={weeks.map((week) => ({
              label: formatDateShort(week.start),
              value: week.rate,
              detail: `${week.marked} marks`,
              tone: flagBelow(week.rate, ATTENDANCE_CONCERN_BELOW),
            }))}
            max={100}
            format={(value) => `${value}%`}
            threshold={{ value: ATTENDANCE_CONCERN_BELOW, label: `${ATTENDANCE_CONCERN_BELOW}% concern line` }}
          />
        )}
      </CardBody>
    </Card>
  );
}

export function ScoreSpreadCard({ bands }: { bands: TutorInsights["scoreBands"] }) {
  const total = bands.reduce((sum, band) => sum + band.count, 0);

  return (
    <Card>
      <CardHeader
        title="Quiz Score Spread"
        description="How graded quiz submissions from the last 90 days are spread across score bands."
      />
      <CardBody className="flex flex-col gap-3">
        {total === 0 ? (
          <EmptyState title="No Graded Quizzes Yet" description="Score bands appear once quizzes are graded." />
        ) : (
          <>
            <p className="text-sm text-secondary">
              <span className="text-2xl font-bold text-primary">{total}</span> graded submission{total === 1 ? "" : "s"}
            </p>
            <BarChart
              data={bands.map((band) => ({
                label: band.label,
                value: band.count,
                detail: `${Math.round((band.count / total) * 100)}%`,
                tone: flagBelow(band.min, SCORE_CONCERN_BELOW),
              }))}
            />
          </>
        )}
      </CardBody>
    </Card>
  );
}
