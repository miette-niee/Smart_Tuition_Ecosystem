import Link from "next/link";
import {
  Calendar,
  CalendarClock,
  ClipboardCheck,
  Clock,
  DoorOpen,
  Percent,
  Repeat,
  User,
  UserX,
  Users,
} from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listAnnouncementsFor } from "@/services/queries/announcements";
import { NoticeBoard } from "@/components/feature/NoticeBoard";
import { CheckInButton } from "@/components/feature/CheckInButton";
import { StaffClockButton } from "@/components/feature/StaffClockButton";
import { tutorCheckIn } from "@/services/actions/attendance";
import { getTodayStaffAttendance } from "@/services/queries/staffAttendance";
import {
  getAttendanceNeedsReview,
  getTutorId,
  getTutorNextSessions,
  getTutorOfferings,
  getTutorReplacements,
  getTutorTodaySessions,
  getUngradedSubmissions,
  getUpcomingStudentLeaves,
} from "@/services/queries/tutor";
import { getTutorInsights } from "@/services/queries/dashboard";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { percentTone } from "@/components/ui/Chart";
import { DashboardStats, type DashboardStat } from "@/components/feature/dashboard/DashboardStats";
import { periodChanges } from "@/components/ui/Trend";
import {
  ClassHealthCard,
  HomeworkTurnInCard,
  ScoreSpreadCard,
  TutorAttendanceTrendCard,
  TutorWatchListCard,
} from "@/components/feature/dashboard/TutorInsightCards";
import { Bento, BentoItem } from "@/components/feature/dashboard/Bento";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { ViewLink } from "@/components/ui/ViewLink";
import { StandardFilter } from "@/components/feature/StandardFilter";
import { formatDate, formatDateShort, formatTimeRange } from "@/lib/format";

export default async function TutorDashboard({
  searchParams,
}: {
  searchParams: Promise<{ standard?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const [notices, tutorId] = await Promise.all([
    listAnnouncementsFor(user.role, user.id),
    getTutorId(user.id),
  ]);

  const [
    today,
    upcoming,
    submissions,
    replacements,
    offerings,
    needsReview,
    todayAttendance,
    upcomingLeaves,
    insights,
  ] = await Promise.all([
    getTutorTodaySessions(tutorId),
    getTutorNextSessions(tutorId),
    getUngradedSubmissions(tutorId),
    getTutorReplacements(tutorId),
    getTutorOfferings(tutorId),
    getAttendanceNeedsReview(tutorId),
    getTodayStaffAttendance(user.id),
    getUpcomingStudentLeaves(tutorId),
    getTutorInsights(tutorId),
  ]);

  const { standard } = await searchParams;

  const standardOptions = [
    ...new Map(
      offerings.map((offering) => [
        offering.subject.gradeLevel.id,
        { value: offering.subject.gradeLevel.id, label: offering.subject.gradeLevel.label },
      ]),
    ).values(),
  ].sort((a, b) => a.label.localeCompare(b.label));

  const showingNext = today.length === 0;
  const sessionsToShowAll = showingNext ? upcoming : today;
  const sessionsToShow = standard
    ? sessionsToShowAll.filter(
        (session) => session.courseOffering.subject.gradeLevel.id === standard,
      )
    : sessionsToShowAll;

  const ungradedAll = submissions.filter((row) => row.gradedAt === null);
  const ungraded = standard
    ? ungradedAll.filter(
        (row) => row.quiz.courseOffering.subject.gradeLevel.id === standard,
      )
    : ungradedAll;
  const pendingReplacementsAll = replacements.filter(
    (row) => row.status === "PENDING",
  );
  const pendingReplacements = standard
    ? pendingReplacementsAll.filter(
        (row) =>
          row.originalSession.courseOffering.subject.gradeLevel.id === standard,
      )
    : pendingReplacementsAll;
  const totalStudents = offerings.reduce(
    (sum, offering) => sum + offering._count.enrolments,
    0,
  );

  const hoursOf = (minutes: number) => Math.round((minutes / 60) * 10) / 10;
  const teachingHours = hoursOf(insights.week.minutes);
  const stats: DashboardStat[] = [
    {
      label: "Classes Today",
      value: today.length,
      detail: `${insights.week.sessions} session${insights.week.sessions === 1 ? "" : "s"} this week`,
      icon: Calendar,
      href: "/tutor/classes",
    },
    {
      label: "Teaching This Week",
      value: `${teachingHours}h`,
      detail: `${insights.week.taught} of ${insights.week.sessions} sessions taught so far`,
      changes: [
        {
          change: hoursOf(insights.week.minutes - insights.week.lastWeekMinutes),
          unit: "h",
          suffix: "vs last week",
          goodWhen: "neither",
        },
      ],
      icon: CalendarClock,
      href: "/tutor/timetable",
    },
    {
      label: "Pending Grading",
      value: ungradedAll.length,
      tone: ungradedAll.length > 0 ? "warning" : "success",
      detail:
        pendingReplacementsAll.length > 0
          ? `${pendingReplacementsAll.length} replacement request${pendingReplacementsAll.length === 1 ? "" : "s"} pending`
          : "Quiz scores to confirm",
      icon: ClipboardCheck,
      href: "/tutor/gradebook",
    },
    {
      label: "Needs Review",
      value: needsReview.length,
      tone: needsReview.length > 0 ? "error" : "success",
      detail: "Auto-marked absent",
      icon: UserX,
      href: "/tutor/attendance",
    },
    {
      label: "Students",
      value: totalStudents,
      tone: insights.watchTotal > 0 ? "warning" : "neutral",
      detail: `Across ${offerings.length} class${offerings.length === 1 ? "" : "es"} · ${insights.watchTotal} to watch`,
      changes: periodChanges(insights.enrolmentMomentum, "week"),
      icon: Users,
      href: "/tutor/students",
    },
    {
      label: "Class Attendance",
      trend: insights.attendanceWeeks.map((week) => week.rate),
      changes: [{ change: insights.attendanceWeeklyChange, unit: " pts", suffix: "vs 3 weeks before" }],
      value: insights.attendanceRate === null ? "—" : `${insights.attendanceRate}%`,
      tone: percentTone(insights.attendanceRate),
      detail:
        insights.quizAverage === null
          ? "Last 30 days"
          : `Last 30 days · quiz average ${insights.quizAverage}%`,
      icon: Percent,
    },
  ];

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        description="Your classes and anything waiting on you."
        action={
          <StaffClockButton
            today={
              todayAttendance && {
                clockInAt: todayAttendance.clockInAt,
                clockOutAt: todayAttendance.clockOutAt,
              }
            }
          />
        }
      />

      <NoticeBoard notices={notices} />

      <DashboardStats stats={stats} />

      {standardOptions.length > 1 && (
        <StandardFilter standard={standard ?? ""} options={standardOptions} basePath="/tutor" />
      )}

      <Bento>
        <BentoItem span="twoThirds">
          <Card>
            <CardHeader
              title={showingNext ? "Next Classes" : "Today's Classes"}
              description={
                showingNext ? "Nothing scheduled for today." : undefined
              }
              action={
                <Link href="/tutor/attendance">
                  <Button variant="secondary" size="sm">
                    Mark Attendance
                  </Button>
                </Link>
              }
            />
            <CardBody>
              {sessionsToShow.length === 0 ? (
                <EmptyState
                  title="No Classes Scheduled"
                  description="Add a class on your timetable and its sessions appear here."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {sessionsToShow.map((session) => (
                    <li
                      key={session.id}
                      className="relative rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop sm:shadow-none"
                    >
                      <Link
                        href={`/tutor/classes/${session.courseOfferingId}`}
                        className="absolute inset-0 rounded-lg"
                        aria-label={`Open ${session.courseOffering.subject.name}`}
                      />

                      <div className="flex flex-col gap-1.5 sm:hidden">
                        <p className="text-sm font-medium text-primary">
                          {session.courseOffering.subject.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                          {showingNext && (
                            <span className="flex items-center gap-1 text-primary">
                              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              {formatDateShort(session.date)}
                            </span>
                          )}
                          <MetaItem icon={Clock}>
                            {formatTimeRange(session.startTime, session.endTime)}
                          </MetaItem>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                            <MetaItem icon={Users}>
                              {session.courseOffering._count.enrolments} student
                              {session.courseOffering._count.enrolments === 1 ? "" : "s"}
                            </MetaItem>
                            {(session.room?.name ?? session.courseOffering.room?.name) && (
                              <MetaItem icon={DoorOpen}>
                                {session.room?.name ?? session.courseOffering.room?.name}
                              </MetaItem>
                            )}
                          </div>
                          {!showingNext && session.courseOffering.allowSelfCheckIn && (
                            <span className="relative z-10">
                              {session.tutorCheckedInAt ? (
                                <Badge tone="success">Checked in</Badge>
                              ) : (
                                <CheckInButton
                                  action={tutorCheckIn}
                                  fields={{ classSessionId: session.id }}
                                />
                              )}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="hidden flex-wrap items-start justify-between gap-3 sm:flex">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-primary">
                            {session.courseOffering.subject.name}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                            <MetaItem icon={Users}>
                              {session.courseOffering._count.enrolments} student
                              {session.courseOffering._count.enrolments === 1 ? "" : "s"}
                            </MetaItem>
                            {(session.room?.name ?? session.courseOffering.room?.name) && (
                              <MetaItem icon={DoorOpen}>
                                {session.room?.name ?? session.courseOffering.room?.name}
                              </MetaItem>
                            )}
                          </p>
                        </div>
                        <div className="relative z-10 flex shrink-0 items-center gap-3">
                          <span className="text-right text-sm text-secondary">
                            {showingNext && (
                              <span className="flex items-center justify-end gap-1 text-primary">
                                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                {formatDateShort(session.date)}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              {formatTimeRange(session.startTime, session.endTime)}
                            </span>
                          </span>
                          {!showingNext && session.courseOffering.allowSelfCheckIn && (
                            session.tutorCheckedInAt ? (
                              <Badge tone="success">Checked in</Badge>
                            ) : (
                              <CheckInButton
                                action={tutorCheckIn}
                                fields={{ classSessionId: session.id }}
                              />
                            )
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        <BentoItem span="third" tall>
          <Card>
            <CardHeader
              title="Waiting on You"
              action={
                <>
                  <ViewLink href="/tutor/gradebook">View Gradebook</ViewLink>
                  <Link href="/tutor/gradebook" className="hidden sm:block">
                    <Button variant="secondary" size="sm">
                      View Gradebook
                    </Button>
                  </Link>
                </>
              }
            />
            <CardBody>
              {ungraded.length === 0 && pendingReplacements.length === 0 ? (
                <EmptyState
                  title="Nothing Outstanding"
                  description="All submissions are confirmed and no replacements are pending."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {ungraded.slice(0, 4).map((submission) => (
                    <li
                      key={submission.id}
                      className="relative rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop sm:shadow-none"
                    >
                      <Link
                        href={`/tutor/quizzes/${submission.quizId}/${submission.studentId}`}
                        className="absolute inset-0 rounded-lg"
                        aria-label={`Grade ${submission.student.user.name}'s submission`}
                      />

                      <div className="flex flex-col gap-1.5 sm:hidden">
                        <Link
                          href={`/tutor/students/${submission.studentId}`}
                          className="relative z-10 flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                        >
                          <User className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                          {submission.student.user.name}
                        </Link>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm text-secondary">
                            {submission.quiz.title}
                          </p>
                          <Badge tone="warning">Confirm score</Badge>
                        </div>
                      </div>

                      <div className="hidden items-start justify-between gap-3 sm:flex">
                        <div className="min-w-0">
                          <Link
                            href={`/tutor/students/${submission.studentId}`}
                            className="relative z-10 flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                          >
                            <User className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                            {submission.student.user.name}
                          </Link>
                          <p className="mt-0.5 text-sm text-secondary">
                            {submission.quiz.title}
                          </p>
                        </div>
                        <Badge tone="warning">Confirm score</Badge>
                      </div>
                    </li>
                  ))}
                  {pendingReplacements.slice(0, 3).map((request) => (
                    <li key={request.id}>
                      <div className="flex flex-col gap-1.5 rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] sm:hidden">
                        <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                          <Repeat className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                          {request.originalSession.courseOffering.subject.name}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-sm text-secondary">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            Move to {formatDate(request.proposedDate)}
                          </p>
                          <Badge tone="warning">Awaiting admin</Badge>
                        </div>
                      </div>

                      <div className="hidden items-start justify-between gap-3 rounded-lg border border-border p-3 sm:flex">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                            <Repeat className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                            {request.originalSession.courseOffering.subject.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-secondary">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            Move to {formatDate(request.proposedDate)}
                          </p>
                        </div>
                        <Badge tone="warning">Awaiting admin</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        <BentoItem span="third">
          <Card>
            <CardHeader
              title="Upcoming Student Leaves"
              description="Approved MC covering your students, current or ahead."
            />
            <CardBody>
              {upcomingLeaves.length === 0 ? (
                <EmptyState
                  title="Nobody's Away"
                  description="Approved leave for your students appears here."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {upcomingLeaves.slice(0, 5).map((leave) => (
                    <li key={leave.id}>
                      <div className="flex flex-col gap-1.5 rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] sm:hidden">
                        <Link
                          href={`/tutor/students/${leave.studentId}`}
                          className="flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                        >
                          <User className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                          {leave.studentName}
                        </Link>
                        <div className="flex items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-sm text-secondary">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            {formatDate(leave.dateFrom)}
                            {leave.dateFrom.getTime() !== leave.dateTo.getTime() &&
                              ` – ${formatDate(leave.dateTo)}`}
                          </p>
                          <Badge tone="neutral">{leave.categoryLabel ?? "Leave"}</Badge>
                        </div>
                      </div>

                      <div className="hidden items-start justify-between gap-3 rounded-lg border border-border p-3 sm:flex">
                        <div className="min-w-0">
                          <Link
                            href={`/tutor/students/${leave.studentId}`}
                            className="flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                          >
                            <User className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                            {leave.studentName}
                          </Link>
                          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-secondary">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            {formatDate(leave.dateFrom)}
                            {leave.dateFrom.getTime() !== leave.dateTo.getTime() &&
                              ` – ${formatDate(leave.dateTo)}`}
                          </p>
                        </div>
                        <Badge tone="neutral">{leave.categoryLabel ?? "Leave"}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        <BentoItem span="third">
          <TutorWatchListCard insights={insights} />
        </BentoItem>
        <BentoItem span="twoThirds">
          <ClassHealthCard classes={insights.classes} />
        </BentoItem>
        <BentoItem span="third">
          <ScoreSpreadCard bands={insights.scoreBands} />
        </BentoItem>
        <BentoItem span="half">
          <TutorAttendanceTrendCard weeks={insights.attendanceWeeks} />
        </BentoItem>
        <BentoItem span="half">
          <HomeworkTurnInCard homework={insights.recentHomework} />
        </BentoItem>
      </Bento>
    </>
  );
}
