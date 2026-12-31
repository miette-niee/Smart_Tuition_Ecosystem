import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getClassAttendancePattern,
  getClassDetail,
  getClassRoster,
} from "@/services/queries/classes";
import { pageMeta, parseTableParams, type RawSearchParams } from "@/services/queries/table";
import { getEnrolmentMomentum } from "@/services/queries/trends";
import { periodChanges } from "@/components/ui/Trend";
import { recentChange } from "@/lib/insights";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { plural, shareOf } from "@/lib/statInsights";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { BarChart, ProgressBar, percentTone } from "@/components/ui/Chart";
import { RosterTable } from "./RosterTable";
import {
  DAY_NAMES,
  formatDateShort,
  formatMoney,
  formatNumber,
  formatTimeRange,
} from "@/lib/format";

const SESSION_TREND_SIZE = 8;

export default async function ClassDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const { id } = await params;
  const raw = await searchParams;
  const tableParams = parseTableParams(raw, { defaultSort: "name" });

  const offering = await getClassDetail(id);
  if (!offering) notFound();

  const [roster, pattern, enrolmentMomentum] = await Promise.all([
    getClassRoster(id, tableParams),
    getClassAttendancePattern(id),
    getEnrolmentMomentum({ id }),
  ]);
  const recentSessions = pattern.slice(-SESSION_TREND_SIZE).map((session) => session.percent);

  const meta = pageMeta(tableParams, roster.total);

  const withAttendance = roster.rows.filter((row) => row.attendanceRate !== null);
  const averageAttendance =
    withAttendance.length === 0
      ? null
      : Math.round(
          withAttendance.reduce((sum, row) => sum + (row.attendanceRate ?? 0), 0) /
            withAttendance.length,
        );

  const withHomework = roster.rows.filter((row) => row.homeworkRate !== null);
  const averageHomework =
    withHomework.length === 0
      ? null
      : Math.round(
          withHomework.reduce((sum, row) => sum + (row.homeworkRate ?? 0), 0) /
            withHomework.length,
        );

  const engaged = roster.rows.filter(
    (row) => (row.participationRate ?? 0) >= 30,
  ).length;

  const fill = Math.round((offering._count.enrolments / offering.capacity) * 100);

  return (
    <>
      <div>
        <Link
          href="/admin/classes"
          className="inline-flex items-center gap-1 text-sm text-secondary hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All Classes
        </Link>
      </div>

      <PageHeader
        title={`${offering.subject.name} · ${offering.subject.gradeLevel.label}`}
        description={`${DAY_NAMES[offering.dayOfWeek]} ${formatTimeRange(
          offering.startTime,
          offering.endTime,
        )} · ${offering.tutor.user.name}${offering.room ? ` · ${offering.room.name}` : ""}`}
        action={
          <Link href={`/admin/enrolments`}>
            <Button variant="secondary">Manage Enrolments</Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Enrolled"
          value={`${formatNumber(offering._count.enrolments)}/${formatNumber(offering.capacity)}`}
          tone={fill >= 100 ? "warning" : fill >= 50 ? "success" : "error"}
          changes={periodChanges(enrolmentMomentum, "week")}
          insight={`${fill}% full · ${plural(Math.max(0, offering.capacity - offering._count.enrolments), "seat")} left`}
        />
        <StatCard
          label="Average Attendance"
          value={averageAttendance === null ? "—" : `${averageAttendance}%`}
          tone={percentTone(averageAttendance)}
          trend={recentSessions}
          changes={[
            {
              change: recentChange([...recentSessions].reverse()),
              unit: " pts",
              suffix: "vs earlier sessions",
            },
          ]}
          insight={`Across ${plural(offering._count.sessions, "session")}`}
        />
        <StatCard
          label="Homework Completion"
          value={averageHomework === null ? "—" : `${averageHomework}%`}
          tone={percentTone(averageHomework)}
          insight={`${plural(offering._count.homework, "piece")} of homework set`}
        />
        <StatCard
          label="Engaged Students"
          value={engaged}
          tone={percentTone(
            roster.rows.length === 0
              ? null
              : Math.round((engaged / roster.rows.length) * 100),
          )}
          insight={shareOf(engaged, roster.rows.length, "students on this page")}
          detail="Answering in 30% or more of their classes"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Attendance by Session"
            description="Every dated session of this class, most recent last."
          />
          <CardBody>
            {pattern.length === 0 ? (
              <EmptyState
                title="Nothing Marked Yet"
                description="Attendance appears once the tutor marks a roster."
              />
            ) : (
              <BarChart
                max={100}
                unit="%"
                data={pattern.slice(-8).map((row) => ({
                  label: formatDateShort(new Date(`${row.date}T00:00:00Z`)),
                  value: row.percent,
                  detail: `${row.total} marks`,
                  tone: percentTone(row.percent),
                }))}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Class Details" />
          <CardBody>
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-secondary">Subject code</dt>
                <dd className="text-primary">{offering.subject.code}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-secondary">Tutor</dt>
                <dd className="text-primary">
                  <Link
                    href={`/admin/users/${offering.tutor.userId}`}
                    className="hover:underline"
                  >
                    {offering.tutor.user.name}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-secondary">Fee</dt>
                <dd className="text-primary">
                  {formatMoney(offering.feePerTerm)}/term
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-secondary">Quizzes</dt>
                <dd className="text-primary">{offering._count.quizzes}</dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-border pt-4">
              <ProgressBar
                label="Seats Filled"
                percent={Math.min(fill, 100)}
                detail={`${offering.capacity - offering._count.enrolments} seat${
                  offering.capacity - offering._count.enrolments === 1 ? "" : "s"
                } free`}
              />
            </div>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Students"
          description="Attendance, homework and participation for everyone enrolled. Participation is recorded by the tutor while marking the roster."
        />
        <CardBody>
          <RosterTable rows={roster.rows} meta={meta} />
        </CardBody>
      </Card>
    </>
  );
}
