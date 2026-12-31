import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ViewLink } from "@/components/ui/ViewLink";
import {
  ATTENDANCE_CONCERN_BELOW,
  ProgressBar,
  RingChart,
  SCORE_CONCERN_BELOW,
  flagBelow,
  percentTone,
  scoreTone,
} from "@/components/ui/Chart";
import { DonutChart, LineChart } from "@/components/ui/TrendCharts";
import { AttendanceStrip } from "./AttendanceStrip";
import { BentoItem } from "./Bento";
import { Trend } from "@/components/ui/Trend";
import type { StudentInsights } from "@/services/queries/dashboard";
import { InsightSection } from "@/components/feature/dashboard/InsightSection";
import { formatDateShort, monthNameLabel } from "@/lib/format";

export interface LearningInsightLinks {
  attendance: string;
  results: string;
  programmes?: string;
}

export type LearningSection = "attendance" | "results" | "homework" | "programmes";

const SECTION_KEY_SUFFIX: Record<LearningSection, string> = {
  attendance: "attendanceBySubject",
  results: "resultsBySubject",
  homework: "homeworkHabits",
  programmes: "programmes",
};

export function hiddenLearningSections(role: "student" | "parent", hiddenKeys: Set<string>): Set<LearningSection> {
  return new Set(
    (Object.keys(SECTION_KEY_SUFFIX) as LearningSection[]).filter((section) =>
      hiddenKeys.has(`${role}.dashboard.${SECTION_KEY_SUFFIX[section]}`),
    ),
  );
}

function SectionAction({ href, label }: { href: string; label: string }) {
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

function AttendanceCard({ insights, href, who }: { insights: StudentInsights; href: string; who: string }) {
  const change =
    insights.attendanceRecent !== null && insights.attendancePrior !== null
      ? insights.attendanceRecent - insights.attendancePrior
      : null;

  return (
    <Card>
      <CardHeader
        title="Attendance by Subject"
        description="Present and late both count as attended. The trend compares the last 30 days with the 30 before."
        action={<SectionAction href={href} label="View Attendance" />}
      />
      <CardBody className="flex flex-col gap-5">
        {insights.attendanceBySubject.length === 0 ? (
          <EmptyState title="No Attendance Yet" description={`Marked sessions for ${who} appear here.`} />
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-secondary">
              <span>
                Last 30 days:{" "}
                <span className="font-medium text-primary">
                  {insights.attendanceRecent === null ? "no sessions" : `${insights.attendanceRecent}%`}
                </span>
              </span>
              <Trend change={change} unit=" pts" suffix="vs previous 30 days" />
            </p>
            <div className="flex flex-col gap-3">
              {insights.attendanceBySubject.map((row) => (
                <ProgressBar
                  key={row.subject}
                  label={row.subject}
                  percent={row.rate}
                  tone={percentTone(row.rate)}
                  detail={`${row.marked} session${row.marked === 1 ? "" : "s"} marked`}
                />
              ))}
            </div>
            <InsightSection title="By Month">
              <LineChart
                points={insights.attendanceByMonth.map((month) => ({
                  label: monthNameLabel(month.code),
                  value: month.rate,
                  detail: `${month.marked} marked`,
                  tone: flagBelow(month.rate, ATTENDANCE_CONCERN_BELOW),
                }))}
                max={100}
                format={(value) => `${value}%`}
              />
            </InsightSection>
            <AttendanceStrip sessions={insights.recentStatuses} />
          </>
        )}
      </CardBody>
    </Card>
  );
}

function ResultsCard({ insights, href, who }: { insights: StudentInsights; href: string; who: string }) {
  return (
    <Card>
      <CardHeader
        title="Results by Subject"
        description="Average of every recorded test. The arrow compares the latest three tests with the three before."
        action={<SectionAction href={href} label="View Results" />}
      />
      <CardBody className="flex flex-col gap-5">
        {insights.scoresBySubject.length === 0 ? (
          <EmptyState title="No Results Yet" description={`Test results for ${who} appear here once recorded.`} />
        ) : (
          <>
            <InsightSection title={`Last ${insights.scoreTimeline.length} tests, oldest first`}>
              <LineChart
                points={insights.scoreTimeline.map((test) => ({
                  label: formatDateShort(test.date),
                  value: test.percent,
                  detail: `${test.subject} · ${test.testName}`,
                  tone: flagBelow(test.percent, SCORE_CONCERN_BELOW),
                }))}
                max={100}
                format={(value) => `${value}%`}
                threshold={{ value: SCORE_CONCERN_BELOW, label: `${SCORE_CONCERN_BELOW}% pass line` }}
              />
            </InsightSection>
            <div className="flex flex-col gap-3">
              {insights.scoresBySubject.map((row) => (
                <ProgressBar
                  key={row.subject}
                  label={row.subject}
                  percent={row.average}
                  tone={scoreTone(row.average)}
                  detail={
                    <span className="inline-flex flex-wrap items-center gap-x-2">
                      {row.tests} test{row.tests === 1 ? "" : "s"}
                      <Trend change={row.change} unit=" pts" suffix="recently" />
                    </span>
                  }
                />
              ))}
            </div>
            <InsightSection title="Latest">
              <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {insights.recentResults.map((result) => (
                  <li key={result.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-primary">{result.testName}</p>
                      <p className="truncate text-xs text-secondary">
                        {result.subject} · {formatDateShort(result.date)}
                      </p>
                    </div>
                    <Badge tone={scoreTone(result.percent)}>
                      {result.score}/{result.maxScore} · {result.percent}%
                    </Badge>
                  </li>
                ))}
              </ul>
            </InsightSection>
          </>
        )}
      </CardBody>
    </Card>
  );
}

function HomeworkCard({ insights }: { insights: StudentInsights }) {
  const { onTime, late, missed, due, onTimeRate } = insights.homework;
  return (
    <Card>
      <CardHeader
        title="Homework Habits"
        description="Every piece of homework that fell due in the last 90 days, counted from the day of enrolment."
      />
      <CardBody className="flex flex-col gap-4">
        {due === 0 ? (
          <EmptyState title="Nothing Has Fallen Due Yet" description="Handed-in homework is tracked here once it's due." />
        ) : (
          <>
            <DonutChart
              slices={[
                { label: "On time", value: onTime, tone: "success" },
                { label: "Late", value: late, tone: "warning" },
                { label: "Missed", value: missed, tone: "error" },
              ]}
              centerValue={`${onTimeRate}%`}
              centerLabel="on time"
            />
            <p className="text-xs text-secondary">
              Across {due} piece{due === 1 ? "" : "s"} of homework.
            </p>
          </>
        )}
      </CardBody>
    </Card>
  );
}

function ProgrammesCard({ insights, href }: { insights: StudentInsights; href?: string }) {
  return (
    <Card>
      <CardHeader
        title="Learning Programmes"
        description="Published lessons completed in each programme."
        action={href ? <SectionAction href={href} label="Open Programmes" /> : undefined}
      />
      <CardBody className="flex flex-wrap justify-center gap-6">
        {insights.programmes.map((programme) => (
          <RingChart
            key={programme.id}
            label={programme.name}
            percent={programme.rate}
            tone="neutral"
            detail={`${programme.completed} of ${programme.lessons} lessons`}
          />
        ))}
      </CardBody>
    </Card>
  );
}

export function LearningInsights({
  insights,
  links,
  who,
  hidden,
}: {
  insights: StudentInsights;
  links: LearningInsightLinks;
  who: string;
  hidden: Set<LearningSection>;
}) {
  const showProgrammes = !hidden.has("programmes") && insights.programmes.length > 0;

  return (
    <>
      {!hidden.has("attendance") && (
        <BentoItem span="third" tall>
          <AttendanceCard insights={insights} href={links.attendance} who={who} />
        </BentoItem>
      )}
      {!hidden.has("results") && (
        <BentoItem span="twoThirds">
          <ResultsCard insights={insights} href={links.results} who={who} />
        </BentoItem>
      )}
      {!hidden.has("homework") && (
        <BentoItem span={showProgrammes ? "third" : "twoThirds"}>
          <HomeworkCard insights={insights} />
        </BentoItem>
      )}
      {showProgrammes && (
        <BentoItem span="third">
          <ProgrammesCard insights={insights} href={links.programmes} />
        </BentoItem>
      )}
    </>
  );
}
