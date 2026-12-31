import {
  BookOpen,
  Bot,
  Bug,
  Bus,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Compass,
  CreditCard,
  FileCheck2,
  Flag,
  GraduationCap,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  MapPin,
  MessageSquare,
  Pencil,
  Receipt,
  Settings,
  Shuffle,
  SquareTerminal,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { RepeatLoop } from "@/components/layout/RepeatLoop";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  primary?: boolean;
}

export const BOTTOM_TAB_ROLES: ReadonlySet<Role> = new Set<Role>(["STUDENT"]);

export const TAB_BAR_HEIGHT = "calc(3.75rem + env(safe-area-inset-bottom))";

export function visibleNavItems(role: Role, hiddenHrefs?: string[]): NavItem[] {
  return hiddenHrefs?.length
    ? NAV_BY_ROLE[role].filter((item) => !hiddenHrefs.includes(item.href))
    : NAV_BY_ROLE[role];
}

export const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  STUDENT: [
    { href: "/student", label: "Dashboard", icon: LayoutDashboard, primary: true },
    { href: "/student/timetable", label: "Timetable", icon: CalendarDays, primary: true },
    { href: "/student/classes", label: "Classes", icon: LayoutGrid, primary: true },
    { href: "/student/fees", label: "Fees", icon: CreditCard },
    { href: "/student/enrolment", label: "Enrolment", icon: GraduationCap },
    { href: "/student/attendance", label: "Attendance", icon: ClipboardCheck },
    { href: "/student/results", label: "Test Results", icon: TrendingUp },
    { href: "/student/messages", label: "Messages", icon: MessageSquare, primary: true },
    { href: "/student/transport", label: "Transport", icon: Bus },
    { href: "/student/application", label: "Application", icon: FileCheck2 },
    { href: "/student/programmes", label: "Programmes", icon: BookOpen },
    { href: "/student/career-exploration", label: "Career Exploration", icon: Compass },
    { href: "/student/settings", label: "Settings", icon: Settings },
  ],
  TUTOR: [
    { href: "/tutor", label: "Dashboard", icon: LayoutDashboard, primary: true },
    { href: "/tutor/timetable", label: "Timetable", icon: CalendarDays, primary: true },
    { href: "/tutor/application", label: "Application", icon: FileCheck2 },
    { href: "/tutor/attendance", label: "Attendance", icon: ClipboardCheck, primary: true },
    { href: "/tutor/gradebook", label: "Gradebook", icon: ClipboardList, primary: true },
    { href: "/tutor/messages", label: "Messages", icon: MessageSquare },
    { href: "/tutor/quizzes", label: "Quizzes", icon: ListChecks },
    { href: "/tutor/homework", label: "Homework", icon: BookOpen },
    { href: "/tutor/classes", label: "Class Streams", icon: LayoutGrid },
    { href: "/tutor/students", label: "Student Performance", icon: TrendingUp },
    { href: "/tutor/payroll", label: "Payroll", icon: Wallet },
    { href: "/tutor/programmes", label: "Programmes", icon: BookOpen },
    { href: "/tutor/settings", label: "Settings", icon: Settings },
  ],
  ADMIN: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, primary: true },
    { href: "/admin/calendar", label: "Calendar", icon: CalendarDays },
    { href: "/admin/fees", label: "Fees", icon: CreditCard },
    { href: "/admin/mc", label: "MC Approvals", icon: FileCheck2 },
    { href: "/admin/messages", label: "Messages", icon: MessageSquare },
    { href: "/admin/ai-assistant", label: "AI Assistant", icon: Bot },
    { href: "/admin/classes", label: "Classes", icon: LayoutGrid, primary: true },
    { href: "/admin/enrolments", label: "Enrolments", icon: GraduationCap },
    { href: "/admin/class-changes", label: "Class Changes", icon: Shuffle },
    { href: "/admin/replacements", label: "Replacements", icon: RepeatLoop },
    { href: "/admin/session-replacements", label: "Reschedule Requests", icon: CalendarClock },
    { href: "/admin/transport", label: "Transport", icon: Bus },
    { href: "/admin/staff-attendance", label: "Staff Attendance", icon: ClipboardCheck },
    { href: "/admin/payroll", label: "Payroll", icon: Wallet },
    { href: "/admin/claims", label: "Claims", icon: Receipt },
    { href: "/admin/reports", label: "Reports", icon: TrendingUp },
    { href: "/admin/programmes", label: "Programmes", icon: BookOpen },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/content", label: "Page Content", icon: Pencil },
    { href: "/admin/settings", label: "Settings", icon: Settings },
  ],
  SYSTEM_ADMIN: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, primary: true },
    { href: "/admin/calendar", label: "Calendar", icon: CalendarDays, primary: true },
    { href: "/admin/fees", label: "Fees", icon: CreditCard, primary: true },
    { href: "/admin/mc", label: "MC Approvals", icon: FileCheck2, primary: true },
    { href: "/admin/ai-assistant", label: "AI Assistant", icon: Bot },
    { href: "/admin/classes", label: "Classes", icon: LayoutGrid },
    { href: "/admin/enrolments", label: "Enrolments", icon: GraduationCap },
    { href: "/admin/class-changes", label: "Class Changes", icon: Shuffle },
    { href: "/admin/replacements", label: "Replacements", icon: RepeatLoop },
    { href: "/admin/session-replacements", label: "Reschedule Requests", icon: CalendarClock },
    { href: "/admin/transport", label: "Transport", icon: Bus },
    { href: "/admin/staff-attendance", label: "Staff Attendance", icon: ClipboardCheck },
    { href: "/admin/payroll", label: "Payroll", icon: Wallet },
    { href: "/admin/claims", label: "Claims", icon: Receipt },
    { href: "/admin/reports", label: "Reports", icon: TrendingUp },
    { href: "/admin/programmes", label: "Programmes", icon: BookOpen },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/content", label: "Page Content", icon: Pencil },
    { href: "/admin/app-reports", label: "App Reports", icon: Flag },
    { href: "/admin/settings", label: "Settings", icon: Settings },
    { href: "/admin/errors", label: "Error Log", icon: Bug },
    { href: "/admin/sql-terminal", label: "SQL Terminal", icon: SquareTerminal },
  ],
  PARENT: [
    { href: "/parent", label: "Dashboard", icon: LayoutDashboard, primary: true },
    { href: "/parent/progress", label: "Progress", icon: TrendingUp, primary: true },
    { href: "/parent/payments", label: "Payments", icon: CreditCard, primary: true },
    { href: "/parent/messages", label: "Messages", icon: MessageSquare, primary: true },
    { href: "/parent/enrolment", label: "Enrolment", icon: GraduationCap },
    { href: "/parent/application", label: "Application", icon: FileCheck2 },
    { href: "/parent/settings", label: "Settings", icon: Settings },
  ],
  DRIVER: [
    { href: "/driver", label: "Dashboard", icon: LayoutDashboard, primary: true },
    { href: "/driver/students", label: "Students", icon: Users, primary: true },
    { href: "/driver/duty", label: "On Duty", icon: MapPin, primary: true },
    { href: "/driver/calendar", label: "Calendar", icon: CalendarDays, primary: true },
    { href: "/driver/availability", label: "Availability", icon: CalendarDays, primary: true },
    { href: "/driver/application", label: "Application", icon: FileCheck2 },
    { href: "/driver/payroll", label: "Payroll", icon: Wallet },
    { href: "/driver/settings", label: "Settings", icon: Settings },
  ],
};

export const NAV_ACTIVE_ALIASES: Record<string, string> = {
  "/tutor/timetable/new": "/tutor/classes",
  "/parent/mc": "/parent/application",
  "/parent/mc/new": "/parent/application",
  "/parent/pickup": "/parent/application",
};

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: "Student",
  TUTOR: "Tutor",
  ADMIN: "Admin",
  PARENT: "Parent",
  DRIVER: "Driver",
  SYSTEM_ADMIN: "System Admin",
};

export function isLockedNavHref(role: Role, href: string): boolean {
  return href === NAV_BY_ROLE[role][0].href || href.endsWith("/settings");
}
