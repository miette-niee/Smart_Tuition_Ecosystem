import Link from "next/link";
import {
  BookOpen,
  Calendar,
  CalendarCheck,
  Clock,
  DoorOpen,
  GraduationCap,
  Percent,
  User,
  Wallet,
} from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import { listAnnouncementsFor } from "@/services/queries/announcements";
import { getHiddenSections } from "@/services/queries/roleSections";
import { NoticeBoard } from "@/components/feature/NoticeBoard";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  getHomeworkForStudent,
  getNextClasses,
  getStudentId,
  getTodayClasses,
} from "@/services/queries/student";
import { getStudentInsights } from "@/services/queries/dashboard";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, type StatTone } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { MetaItem } from "@/components/ui/MetaItem";
import { ViewLink } from "@/components/ui/ViewLink";
import { percentTone, scoreTone } from "@/components/ui/Chart";
import { DashboardStats, type DashboardStat } from "@/components/feature/dashboard/DashboardStats";
import { pointChange } from "@/lib/insights";
import { LearningInsights, hiddenLearningSections } from "@/components/feature/dashboard/LearningInsights";
import { Bento, BentoItem } from "@/components/feature/dashboard/Bento";
import {
  dueDateLabel,
  formatDate,
  formatMoney,
  formatRelativeDay,
  formatTimeRange,
  humanise,
  requestTone,
} from "@/lib/format";
import { startOfToday } from "@/services/queries/common";

function attendanceRateTone(rate: number | null): StatTone {
  if (rate === null) return "neutral";
  if (rate >= 80) return "success";
  if (rate >= 50) return "warning";
  return "error";
}

function feesTone(outstanding: number, overdueCount: number): StatTone {
  if (overdueCount > 0) return "error";
  return outstanding > 0 ? "warning" : "success";
}

const HOMEWORK_PREVIEW_SIZE = 5;

export default async function StudentDashboard() {
  const user = await requireRole(Role.STUDENT);
  const [notices, studentId, hiddenSections] = await Promise.all([
    listAnnouncementsFor(user.role, user.id),
    getStudentId(user.id),
    getHiddenSections(Role.STUDENT),
  ]);

  const [todayClasses, nextClasses, homework, insights, pendingMC] = await Promise.all([
    getTodayClasses(studentId),
    getNextClasses(studentId),
    getHomeworkForStudent(studentId),
    getStudentInsights(studentId),
    prisma.leaveRequestDetail.findFirst({
      where: { approvalRequest: { requesterId: user.id, status: "PENDING" } },
      select: {
        approvalRequestId: true,
        dateFrom: true,
        dateTo: true,
        approvalRequest: { select: { status: true } },
      },
      orderBy: { approvalRequest: { submittedAt: "desc" } },
    }),
  ]);

  const showingNext = todayClasses.length === 0;
  const classesToShow = showingNext ? nextClasses : todayClasses;

  const today = startOfToday();
  const dueSoon = homework.filter(
    (item) => item.submissions[0]?.status !== "SUBMITTED" && item.dueDate >= today,
  );
  const overdue = homework.filter(
    (item) => item.submissions[0]?.status !== "SUBMITTED" && item.dueDate < today,
  );
  const dueSoonShown = dueSoon.slice(0, HOMEWORK_PREVIEW_SIZE);
  const overdueShown = overdue.slice(0, HOMEWORK_PREVIEW_SIZE - dueSoonShown.length);

  const attendanceChange = pointChange(insights.attendanceRecent, insights.attendancePrior);
  const onTimeMonths = insights.homework.onTimeByMonth;
  const { fees } = insights;

  const stats: DashboardStat[] = [
    {
      label: "Classes Today",
      value: todayClasses.length,
      detail: `${insights.classesThisWeek} this week`,
      icon: Calendar,
      href: "/student/timetable",
    },
    {
      label: "Overall Attendance",
      value: insights.attendanceRate === null ? "—" : `${insights.attendanceRate}%`,
      tone: attendanceRateTone(insights.attendanceRate),
      detail:
        insights.attendanceRate === null
          ? "No marked sessions yet"
          : insights.attendanceRecent === null
            ? "No sessions in the last 30 days"
            : `${insights.attendanceRecent}% in the last 30 days`,
      changes: [{ change: attendanceChange, unit: " pts", suffix: "vs previous 30 days" }],
      trend: insights.attendanceByMonth.map((month) => month.rate),
      icon: Percent,
      href: "/student/attendance",
    },
    {
      label: "Average Score",
      value: insights.scoreAverage === null ? "—" : `${insights.scoreAverage}%`,
      tone: scoreTone(insights.scoreAverage),
      detail: insights.scoreAverage === null ? "No results yet" : `Across ${insights.scoresBySubject.length} subjects`,
      trend: insights.scoreTimeline.map((test) => test.percent),
      changes: [{ change: insights.scoreChange, unit: " pts", suffix: "vs earlier tests" }],
      icon: GraduationCap,
      href: "/student/results",
    },
    {
      label: "Homework Outstanding",
      value: dueSoon.length + overdue.length,
      tone: overdue.length > 0 ? "error" : dueSoon.length > 0 ? "warning" : "success",
      detail: overdue.length > 0 ? `${overdue.length} overdue` : dueSoon.length > 0 ? "None overdue" : "Nothing open to hand in",
      icon: BookOpen,
      href: "/student/classes",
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
      href: "/student/fees",
    },
  ];

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        description="Everything that needs you today, and how you're doing."
      />

      {!hiddenSections.has("student.dashboard.notices") && <NoticeBoard notices={notices} />}

      {!hiddenSections.has("student.dashboard.stats") && <DashboardStats stats={stats} />}

      {pendingMC && (
        <Card>
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-primary">
                MC application awaiting review
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-secondary">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {formatDate(pendingMC.dateFrom)} – {formatDate(pendingMC.dateTo)}
              </p>
            </div>
            <Badge tone={requestTone[pendingMC.approvalRequest.status]}>
              {humanise(pendingMC.approvalRequest.status)}
            </Badge>
          </CardBody>
        </Card>
      )}

      <Bento>
        {!hiddenSections.has("student.dashboard.todayClasses") && (
        <BentoItem span="twoThirds">
          <Card>
            <CardHeader
              title={showingNext ? "Next Classes" : "Today's Classes"}
              description={
                showingNext ? "Nothing scheduled for today." : undefined
              }
              action={
                <>
                  <ViewLink href="/student/timetable">View Timetable</ViewLink>
                  <Link href="/student/timetable" className="hidden sm:block">
                    <Button variant="secondary" size="sm">
                      View Timetable
                    </Button>
                  </Link>
                </>
              }
            />
            <CardBody>
              {classesToShow.length === 0 ? (
                <EmptyState
                  title="No Classes Scheduled"
                  description="Once you enrol in a class its sessions appear here."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {classesToShow.map((session) => (
                    <li key={session.id}>
                      <Link
                        href={`/student/classes/${session.courseOfferingId}`}
                        className="flex flex-col gap-1.5 rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] active:bg-surface sm:hidden"
                      >
                        <p className="text-sm font-medium text-primary">
                          {session.courseOffering.subject.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                          {showingNext && (
                            <span className="text-primary">
                              {formatRelativeDay(session.date, today)}
                            </span>
                          )}
                          <MetaItem icon={Clock}>
                            {formatTimeRange(session.startTime, session.endTime)}
                          </MetaItem>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                          <MetaItem icon={User}>
                            {session.courseOffering.tutor.user.name}
                          </MetaItem>
                          {(session.room?.name ?? session.courseOffering.room?.name) && (
                            <MetaItem icon={DoorOpen}>
                              {session.room?.name ?? session.courseOffering.room?.name}
                            </MetaItem>
                          )}
                        </div>
                      </Link>

                      <Link
                        href={`/student/classes/${session.courseOfferingId}`}
                        className="hidden items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop sm:flex"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-primary">
                            {session.courseOffering.subject.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                            <MetaItem icon={User}>
                              {session.courseOffering.tutor.user.name}
                            </MetaItem>
                            {(session.room?.name ?? session.courseOffering.room?.name) && (
                              <MetaItem icon={DoorOpen}>
                                {session.room?.name ?? session.courseOffering.room?.name}
                              </MetaItem>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 text-right text-sm text-secondary">
                          {showingNext && (
                            <span className="block text-primary">
                              {formatRelativeDay(session.date, today)}
                            </span>
                          )}
                          <MetaItem icon={Clock}>
                            {formatTimeRange(session.startTime, session.endTime)}
                          </MetaItem>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        )}

        {!hiddenSections.has("student.dashboard.homeworkDueSoon") && (
        <BentoItem span="third">
          <Card>
            <CardHeader
              title="Homework Due Soon"
              action={
                <>
                  <ViewLink href="/student/classes">View All Classes</ViewLink>
                  <Link href="/student/classes" className="hidden sm:block">
                    <Button variant="secondary" size="sm">
                      View All Classes
                    </Button>
                  </Link>
                </>
              }
            />
            <CardBody>
              {overdue.length === 0 && dueSoon.length === 0 ? (
                <EmptyState
                  title="Nothing Outstanding"
                  description="Everything assigned so far has been submitted."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {[...overdueShown, ...dueSoonShown].map((item) => {
                    const isOverdue = item.dueDate < today;
                    const label = dueDateLabel(item.dueDate, today);
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/student/classes/${item.courseOfferingId}/classwork/${item.id}`}
                          className="flex flex-col gap-1.5 rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] active:bg-surface sm:hidden"
                        >
                          <p className="text-sm font-medium text-primary">
                            {item.title}
                          </p>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm text-secondary">
                              {item.courseOffering.subject.name}
                            </p>
                            <Badge tone={isOverdue || label === "Today" ? "error" : "warning"}>
                              {isOverdue ? "Overdue" : label}
                            </Badge>
                          </div>
                        </Link>

                        <Link
                          href={`/student/classes/${item.courseOfferingId}/classwork/${item.id}`}
                          className="hidden items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop sm:flex"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-primary">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-sm text-secondary">
                              {item.courseOffering.subject.name}
                            </p>
                          </div>
                          <Badge tone={isOverdue || label === "Today" ? "error" : "warning"}>
                            {isOverdue ? "Overdue" : label}
                          </Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        )}

        <LearningInsights
          insights={insights}
          links={{ attendance: "/student/attendance", results: "/student/results", programmes: "/student/programmes" }}
          who="you"
          hidden={hiddenLearningSections("student", hiddenSections)}
        />
      </Bento>
    </>
  );
}
