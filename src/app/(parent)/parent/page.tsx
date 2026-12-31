import Link from "next/link";
import { BookOpen, Calendar, CalendarCheck, Clock, GraduationCap, Percent, User, Wallet } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listAnnouncementsFor } from "@/services/queries/announcements";
import { NoticeBoard } from "@/components/feature/NoticeBoard";
import { getHiddenSections } from "@/services/queries/roleSections";
import { getChildOverview, resolveSelectedChild } from "@/services/queries/parent";
import { getStudentInsights } from "@/services/queries/dashboard";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, type StatTone } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ChildSwitcher } from "@/components/feature/ChildSwitcher";
import { percentTone, scoreTone } from "@/components/ui/Chart";
import { DashboardStats, type DashboardStat } from "@/components/feature/dashboard/DashboardStats";
import { pointChange } from "@/lib/insights";
import { LearningInsights, hiddenLearningSections } from "@/components/feature/dashboard/LearningInsights";
import { Bento, BentoItem } from "@/components/feature/dashboard/Bento";
import {
  formatDate,
  formatMoney,
  formatTimeRange,
  homeworkDueLabel,
  homeworkDueTone,
} from "@/lib/format";

function feesTone(outstanding: number, overdueCount: number): StatTone {
  if (overdueCount > 0) return "error";
  return outstanding > 0 ? "warning" : "success";
}

export default async function ParentDashboard({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  const user = await requireRole(Role.PARENT);
  const { child } = await searchParams;
  const [notices, hiddenSections, { children, selected }] = await Promise.all([
    listAnnouncementsFor(user.role, user.id),
    getHiddenSections(Role.PARENT),
    resolveSelectedChild(user.id, child),
  ]);

  if (!selected) {
    return (
      <>
        <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} />
        <NoticeBoard notices={notices} />
        <EmptyState
          title="No Children Linked to Your Account"
          description="Ask the center to link your child's account to yours — an admin does this from user management."
        />
      </>
    );
  }

  const [overview, insights] = await Promise.all([
    getChildOverview(selected.studentId),
    getStudentInsights(selected.studentId),
  ]);
  const childQuery = `child=${selected.studentId}`;
  const attendanceChange = pointChange(insights.attendanceRecent, insights.attendancePrior);
  const onTimeMonths = insights.homework.onTimeByMonth;
  const { fees } = insights;

  const stats: DashboardStat[] = [
    {
      label: "Classes",
      value: overview.enrolments.length,
      detail: `${selected.gradeLevel} · ${insights.classesThisWeek} session${insights.classesThisWeek === 1 ? "" : "s"} this week`,
      icon: GraduationCap,
      href: `/parent/enrolment?${childQuery}`,
    },
    {
      label: "Attendance",
      value: overview.attendanceRate === null ? "—" : `${overview.attendanceRate}%`,
      tone: percentTone(overview.attendanceRate),
      detail: overview.attendanceRate === null ? "No marked sessions yet" : `${overview.markedSessions} marked`,
      changes: [{ change: attendanceChange, unit: " pts", suffix: "vs previous 30 days" }],
      trend: insights.attendanceByMonth.map((month) => month.rate),
      icon: Percent,
      href: `/parent/progress?${childQuery}#attendance`,
    },
    {
      label: "Average Score",
      value: insights.scoreAverage === null ? "—" : `${insights.scoreAverage}%`,
      tone: scoreTone(insights.scoreAverage),
      detail: insights.scoreAverage === null ? "No results yet" : `Across ${insights.scoresBySubject.length} subjects`,
      trend: insights.scoreTimeline.map((test) => test.percent),
      changes: [{ change: insights.scoreChange, unit: " pts", suffix: "vs earlier tests" }],
      icon: GraduationCap,
      href: `/parent/progress?${childQuery}`,
    },
    {
      label: "Homework Outstanding",
      value: insights.homework.outstanding,
      tone: insights.homework.overdue > 0 ? "error" : insights.homework.outstanding > 0 ? "warning" : "success",
      detail:
        insights.homework.overdue > 0
          ? `${insights.homework.overdue} overdue`
          : insights.homework.outstanding > 0
            ? "None overdue"
            : "Nothing open to hand in",
      icon: BookOpen,
    },
    {
      label: "Homework On Time",
      value: insights.homework.onTimeRate === null ? "—" : `${insights.homework.onTimeRate}%`,
      tone: percentTone(insights.homework.onTimeRate),
      detail: insights.homework.due === 0 ? "Nothing due yet" : `${insights.homework.missed} missed in 90 days`,
      trend: onTimeMonths.map((month) => month.rate),
      changes: [
        {
          change: pointChange(onTimeMonths.at(-1)?.rate ?? null, onTimeMonths.at(-2)?.rate ?? null),
          unit: " pts",
          suffix: "vs last month",
        },
      ],
      icon: CalendarCheck,
    },
    {
      label: "Fees Outstanding",
      value: formatMoney(fees.outstanding),
      tone: feesTone(fees.outstanding, fees.overdueCount),
      detail:
        fees.overdueCount > 0
          ? `${fees.overdueCount} invoice${fees.overdueCount === 1 ? "" : "s"} overdue`
          : fees.nextDue
            ? `Next due ${formatDate(fees.nextDue)}`
            : "All paid",
      icon: Wallet,
      href: `/parent/payments?${childQuery}`,
    },
  ];

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        description={
          children.length > 1
            ? "Switch between your children below."
            : `How ${selected.name} is doing.`
        }
      />

      <ChildSwitcher options={children} selectedId={selected.studentId} />

      {!hiddenSections.has("parent.dashboard.announcements") && (
        <NoticeBoard notices={notices} />
      )}

      {!hiddenSections.has("parent.dashboard.stats") && <DashboardStats stats={stats} />}

      <Bento>
        {!hiddenSections.has("parent.dashboard.nextClasses") && (
        <BentoItem span="twoThirds">
          <Card>
            <CardHeader title="Next Classes" />
            <CardBody>
              {overview.nextSessions.length === 0 ? (
                <EmptyState
                  title="No Upcoming Classes"
                  description="Enrol in a class to see the schedule here."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {overview.nextSessions.map((session) => (
                    <li
                      key={session.id}
                      className="relative rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop sm:shadow-none"
                    >
                      <Link
                        href={`/parent/progress?child=${selected.studentId}&courseOfferingId=${session.courseOfferingId}`}
                        className="absolute inset-0 rounded-lg"
                        aria-label={`Open ${session.courseOffering.subject.name} progress`}
                      />

                      <div className="flex flex-col gap-1.5 sm:hidden">
                        <p className="text-sm font-medium text-primary">
                          {session.courseOffering.subject.name}
                          {session.status === "CANCELLED" && (
                            <Badge tone="error" className="ml-2">
                              Cancelled
                            </Badge>
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            {formatDate(session.date)}
                          </span>
                          {session.status !== "CANCELLED" && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              {formatTimeRange(session.startTime, session.endTime)}
                            </span>
                          )}
                        </div>
                        <p className="flex items-center gap-1 text-sm text-secondary">
                          {session.status === "CANCELLED" ? (
                            session.cancellationReason
                          ) : (
                            <>
                              <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              {session.courseOffering.tutor.user.name}
                            </>
                          )}
                        </p>
                      </div>

                      <div className="hidden items-start justify-between gap-3 sm:flex">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-primary">
                            {session.courseOffering.subject.name}
                            <span className="ml-2 inline-flex items-center gap-1 font-normal text-secondary">
                              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              {formatDate(session.date)}
                            </span>
                            {session.status === "CANCELLED" && (
                              <Badge tone="error" className="ml-2">
                                Cancelled
                              </Badge>
                            )}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-sm text-secondary">
                            {session.status === "CANCELLED" ? (
                              session.cancellationReason
                            ) : (
                              <>
                                <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                {session.courseOffering.tutor.user.name}
                              </>
                            )}
                          </p>
                        </div>
                        {session.status !== "CANCELLED" && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-sm text-secondary">
                            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            {formatTimeRange(session.startTime, session.endTime)}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        )}

        {!hiddenSections.has("parent.dashboard.homeworkOutstanding") && (
        <BentoItem span="third">
          <Card>
            <CardHeader title="Homework Outstanding" />
            <CardBody>
              {overview.outstandingHomework.length === 0 ? (
                <EmptyState
                  title="Nothing Outstanding"
                  description={`${selected.name} has submitted everything assigned so far.`}
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {overview.outstandingHomework.map((item) => (
                    <li
                      key={item.id}
                      className="relative rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop sm:shadow-none"
                    >
                      <Link
                        href={`/parent/homework/${item.id}?child=${selected.studentId}`}
                        className="absolute inset-0 rounded-lg"
                        aria-label={`Open ${item.title}`}
                      />

                      <div className="flex flex-col gap-1.5 sm:hidden">
                        <p className="text-sm font-medium text-primary">
                          {item.title}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm text-secondary">
                            {item.courseOffering.subject.name}
                          </p>
                          <Badge tone={homeworkDueTone(item.dueDate, new Date())}>
                            {homeworkDueLabel(item.dueDate, new Date())}
                          </Badge>
                        </div>
                      </div>

                      <div className="hidden items-start justify-between gap-3 sm:flex">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-primary">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-sm text-secondary">
                            {item.courseOffering.subject.name}
                          </p>
                        </div>
                        <Badge tone={homeworkDueTone(item.dueDate, new Date())}>
                          {homeworkDueLabel(item.dueDate, new Date())}
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        )}

        <LearningInsights
          insights={insights}
          links={{
            attendance: `/parent/progress?${childQuery}#attendance`,
            results: `/parent/progress?${childQuery}`,
          }}
          who={selected.name}
          hidden={hiddenLearningSections("parent", hiddenSections)}
        />
      </Bento>
    </>
  );
}
