import { Role } from "@prisma/client";

export interface PageSection {
  key: string;
  href: string;
  label: string;
}

export const SECTIONS_BY_ROLE: Record<Role, PageSection[]> = {
  STUDENT: [
    { key: "student.dashboard.notices", href: "/student", label: "Notice Board" },
    { key: "student.dashboard.stats", href: "/student", label: "Summary Stats" },
    { key: "student.dashboard.todayClasses", href: "/student", label: "Today's Classes" },
    { key: "student.dashboard.homeworkDueSoon", href: "/student", label: "Homework Due Soon" },
    { key: "student.dashboard.attendanceBySubject", href: "/student", label: "Attendance by Subject" },
    { key: "student.dashboard.resultsBySubject", href: "/student", label: "Results by Subject" },
    { key: "student.dashboard.homeworkHabits", href: "/student", label: "Homework Habits" },
    { key: "student.dashboard.programmes", href: "/student", label: "Learning Programmes" },
    { key: "student.attendance.bySubject", href: "/student/attendance", label: "By Subject" },
    { key: "student.attendance.history", href: "/student/attendance", label: "History" },
  ],
  PARENT: [
    { key: "parent.dashboard.announcements", href: "/parent", label: "Announcements" },
    { key: "parent.dashboard.stats", href: "/parent", label: "Summary Stats" },
    { key: "parent.dashboard.nextClasses", href: "/parent", label: "Next Classes" },
    {
      key: "parent.dashboard.homeworkOutstanding",
      href: "/parent",
      label: "Homework Outstanding",
    },
    { key: "parent.dashboard.attendanceBySubject", href: "/parent", label: "Attendance by Subject" },
    { key: "parent.dashboard.resultsBySubject", href: "/parent", label: "Results by Subject" },
    { key: "parent.dashboard.homeworkHabits", href: "/parent", label: "Homework Habits" },
    { key: "parent.dashboard.programmes", href: "/parent", label: "Learning Programmes" },
  ],
  TUTOR: [],
  DRIVER: [],
  ADMIN: [],
  SYSTEM_ADMIN: [],
};

export function sectionsForRole(role: Role): PageSection[] {
  return SECTIONS_BY_ROLE[role] ?? [];
}

export function isKnownSection(role: Role, key: string): boolean {
  return sectionsForRole(role).some((section) => section.key === key);
}
