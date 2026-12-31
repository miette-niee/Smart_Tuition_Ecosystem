import Link from "next/link";
import {
  AlertTriangle,
  Armchair,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileText,
  Flag,
  LogIn,
  Percent,
  Settings as SettingsIcon,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole, type SessionUser } from "@/middleware/auth/guards";
import { listAnnouncementsFor } from "@/services/queries/announcements";
import { NoticeBoard } from "@/components/feature/NoticeBoard";
import { getAdminOverview } from "@/services/queries/admin";
import { getAdminInsights, getSystemInsights } from "@/services/queries/dashboard";
import { getTodayStaffAttendance } from "@/services/queries/staffAttendance";
import { StaffClockButton } from "@/components/feature/StaffClockButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { percentTone } from "@/components/ui/Chart";
import { DashboardStats, type DashboardStat } from "@/components/feature/dashboard/DashboardStats";
import { periodChanges } from "@/components/ui/Trend";
import {
  AtRiskCard,
  AttendancePatternsCard,
  AttendanceTrendCard,
  ClassFillCard,
  EnrolmentsBySubjectCard,
  InvoiceMixCard,
  RevenueCard,
  StudentsByGradeCard,
  TeachingLoadCard,
} from "@/components/feature/dashboard/AdminInsightCards";
import { ErrorsCard, SignupsCard, UsersByRoleCard } from "@/components/feature/dashboard/SystemInsightCards";
import { Bento, BentoItem } from "@/components/feature/dashboard/Bento";
import { GenerateSessionsForm } from "./GenerateSessionsForm";
import { formatMoney } from "@/lib/format";
import { compactMoney, percentChange, pointChange, ratePercent } from "@/lib/insights";
import { plural, waitingSince } from "@/lib/statInsights";
import { getFeeMomentum } from "@/services/queries/trends";

const SYSTEM_ADMIN_LINKS = [
  { href: "/admin/users", icon: Users, title: "Users", description: "Approve accounts, change roles, suspend access." },
  { href: "/admin/content", icon: FileText, title: "Page Content", description: "Public page wording, and center-wide announcements." },
  { href: "/admin/settings", icon: SettingsIcon, title: "Settings", description: "Center config, invoicing, subjects, dropdown options." },
] as const;

async function SystemAdminDashboard({ user }: { user: SessionUser }) {
  const [notices, insights] = await Promise.all([listAnnouncementsFor(user.role, user.id), getSystemInsights()]);

  const stats: DashboardStat[] = [
    {
      label: "Active Users",
      value: insights.activeUsers,
      detail: insights.suspendedUsers > 0 ? `${insights.suspendedUsers} suspended` : "None suspended",
      icon: Users,
      href: "/admin/users",
      trend: insights.signupsByMonth.map((month) => month.count),
      changes: [
        { change: insights.signupsByMonth.at(-1)?.count ?? null, suffix: "signed up this month" },
        { change: insights.signupsByMonth.at(-2)?.count ?? null, suffix: "last month" },
      ],
    },
    {
      label: "Signed In This Week",
      value: insights.signedInThisWeek,
      detail: insights.signInRate === null ? "No active users" : `${insights.signInRate}% of active users`,
      icon: LogIn,
    },
    {
      label: "Awaiting Approval",
      value: insights.pendingUsers,
      tone: insights.pendingUsers > 0 ? "warning" : "success",
      detail: waitingSince(insights.oldestPendingUserAt),
      icon: UserPlus,
      href: "/admin/users",
    },
    {
      label: "Errors Today",
      value: insights.errorsToday,
      tone: insights.errorsToday > 0 ? "error" : "success",
      detail: `${plural(insights.errorsThisWeek, "error")} in the last 7 days`,
      icon: AlertTriangle,
      href: "/admin/errors",
      trend: insights.errorDays.map((day) => day.count),
      changes: [{ change: insights.errorsToday - insights.errorsDayBefore, suffix: "vs the day before", goodWhen: "down" }],
    },
    {
      label: "Open App Reports",
      value: insights.openReports,
      tone: insights.openReports > 0 ? "warning" : "success",
      detail: insights.openReports > 0 ? "Problems people reported" : "Nothing reported",
      changes: periodChanges(insights.openReportMomentum, "week", { goodWhen: "down" }),
      icon: Flag,
      href: "/admin/app-reports",
    },
    {
      label: "Staff With MFA",
      value: insights.staffMfaRate === null ? "—" : `${insights.staffMfaRate}%`,
      tone: insights.staffWithoutMfa > 0 ? "warning" : "success",
      detail:
        insights.staffWithoutMfa > 0
          ? `${plural(insights.staffWithoutMfa, "account")} not enrolled yet`
          : "Every account that needs it",
      icon: ShieldCheck,
    },
  ];

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        description="How the system is holding up, and where to configure it."
      />
      <NoticeBoard notices={notices} />
      <DashboardStats stats={stats} />
      <Bento>
        <BentoItem span="twoThirds" tall>
          <ErrorsCard insights={insights} />
        </BentoItem>
        <BentoItem span="third">
          <UsersByRoleCard insights={insights} />
        </BentoItem>
        <BentoItem span="third">
          <SignupsCard insights={insights} />
        </BentoItem>
      </Bento>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SYSTEM_ADMIN_LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            <Card className="h-full transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop">
              <CardBody className="flex h-full flex-col gap-2">
                <div className="flex items-center gap-2">
                  <link.icon className="h-5 w-5 shrink-0 text-secondary" aria-hidden />
                  <p className="text-sm font-medium text-primary">{link.title}</p>
                </div>
                <p className="text-sm text-secondary">{link.description}</p>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}

export default async function AdminDashboard() {
  const user = await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  if (user.role === Role.SYSTEM_ADMIN) return <SystemAdminDashboard user={user} />;

  const [notices, overview, insights, todayAttendance, feeMomentum] = await Promise.all([
    listAnnouncementsFor(user.role, user.id),
    getAdminOverview(),
    getAdminInsights(),
    getTodayStaffAttendance(user.id),
    getFeeMomentum(),
  ]);

  const queue = [
    { href: "/admin/users", label: "Accounts awaiting approval", count: overview.pendingUsers },
    ...insights.queue,
    { href: "/admin/fees", label: "Overdue invoices", count: overview.overdueInvoices },
  ].filter((item) => item.count > 0);

  const attendanceChange = pointChange(insights.attendanceRecent, insights.attendancePrior);
  const { classFill, thisMonthRevenue, lastMonthRevenue } = insights;

  const stats: DashboardStat[] = [
    {
      label: "Active Students",
      value: overview.activeStudents,
      tone: overview.activeStudents > 0 ? "success" : "error",
      changes: [
        { change: insights.joinedThisMonth, suffix: "joined this month" },
        { change: insights.joinedLastMonth, suffix: "last month" },
      ],
      icon: Users,
      href: "/admin/enrolments",
    },
    {
      label: "Sessions Today",
      value: overview.sessionsToday,
      tone: overview.sessionsToday > 0 ? "success" : "warning",
      detail: `${plural(insights.sessionsThisWeek, "session")} this week`,
      icon: CalendarClock,
      href: "/admin/calendar",
    },
    {
      label: "Collected This Month",
      value: formatMoney(thisMonthRevenue.collected),
      tone: "success",
      detail:
        thisMonthRevenue.billed > 0
          ? `${ratePercent(thisMonthRevenue.collected, thisMonthRevenue.billed)}% of ${compactMoney(thisMonthRevenue.billed)} billed`
          : undefined,
      changes: [
        {
          change: percentChange(thisMonthRevenue.collected, lastMonthRevenue.collected),
          unit: "%",
          suffix: "vs last month",
        },
      ],
      icon: CheckCircle2,
      href: "/admin/fees",
      trend: insights.revenue.map((month) => month.collected),
    },
    {
      label: "Outstanding Fees",
      value: formatMoney(overview.outstanding),
      tone: overview.overdueInvoices > 0 ? "error" : overview.outstanding > 0 ? "warning" : "success",
      detail: `${plural(overview.overdueInvoices, "invoice")} overdue`,
      changes: periodChanges(feeMomentum.outstanding, "week", { goodWhen: "down", format: compactMoney }),
      icon: Wallet,
      href: "/admin/fees",
    },
    {
      label: "Attendance",
      value: insights.attendanceRecent === null ? "—" : `${insights.attendanceRecent}%`,
      tone: percentTone(insights.attendanceRecent),
      detail: insights.attendanceRecent === null ? "No marked sessions in 4 weeks" : "Present or late, last 4 weeks",
      changes: [{ change: attendanceChange, unit: " pts", suffix: "vs the 4 weeks before" }],
      icon: Percent,
      href: "/admin/reports",
      trend: insights.attendanceWeeks.map((week) => week.rate),
    },
    {
      label: "Seats Filled",
      value: classFill.rate === null ? "—" : `${classFill.rate}%`,
      detail: `${classFill.filled} of ${classFill.seats} seats · ${classFill.underHalf} under half full`,
      changes: periodChanges(insights.enrolmentMomentum, "week", { unit: " seats" }),
      icon: Armchair,
      href: "/admin/classes",
    },
  ];

  return (
    <>
      <PageHeader
        className="hidden sm:flex"
        title={`Hello, ${user.name.split(" ")[0]}`}
        description="What the center needs from you today, and how it's doing."
        action={<div className="hidden md:block"><StaffClockButton today={todayAttendance} /></div>}
      />

      <NoticeBoard notices={notices} />

      <DashboardStats stats={stats} />

      <Bento>
        <BentoItem span="twoThirds">
          <RevenueCard insights={insights} />
        </BentoItem>
        <BentoItem span="third" tall>
          <Card>
            <CardHeader title="Needs a Decision" />
            <CardBody className={queue.length === 0 ? undefined : "p-0"}>
              {queue.length === 0 ? (
                <EmptyState
                  title="Nothing Waiting"
                  description="Approvals and overdue invoices appear here."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {queue.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-sm text-primary transition-colors hover:bg-surface active:bg-surface"
                      >
                        <span>{item.label}</span>
                        <span className="flex items-center gap-2">
                          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-warning-surface px-1.5 text-xs font-semibold text-warning sm:hidden">
                            {item.count}
                          </span>
                          <span className="hidden font-semibold sm:inline">{item.count}</span>
                          <ChevronRight className="h-4 w-4 text-secondary" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        <BentoItem span="third">
          <InvoiceMixCard insights={insights} />
        </BentoItem>
        <BentoItem span="third">
          <StudentsByGradeCard insights={insights} />
        </BentoItem>
        <BentoItem span="half">
          <AttendanceTrendCard insights={insights} />
        </BentoItem>
        <BentoItem span="half" tall>
          <AtRiskCard insights={insights} />
        </BentoItem>
        <BentoItem span="half">
          <AttendancePatternsCard insights={insights} />
        </BentoItem>
        <BentoItem span="third">
          <EnrolmentsBySubjectCard insights={insights} />
        </BentoItem>
        <BentoItem span="twoThirds">
          <ClassFillCard insights={insights} />
        </BentoItem>
        <BentoItem span="half">
          <TeachingLoadCard insights={insights} />
        </BentoItem>
        <BentoItem span="half">
          <Card>
            <CardHeader
              title="Timetable Sessions"
              description="Sessions are dated instances of each weekly class. Generate them ahead of time."
            />
            <CardBody className="flex flex-col gap-4">
              <GenerateSessionsForm />
              <Link href="/admin/enrolments">
                <Button variant="secondary" className="w-full">
                  Enrolment oversight
                </Button>
              </Link>
            </CardBody>
          </Card>
        </BentoItem>
      </Bento>
    </>
  );
}
