import { Role } from "@prisma/client";
import {
  Banknote,
  CalendarClock,
  CalendarPlus,
  FileCheck2,
  GraduationCap,
  Truck,
  type LucideIcon,
} from "lucide-react";

export interface CalendarDayAction {
  key: string;
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  carriesDate?: boolean;
}

const ACTIONS_BY_ROLE: Record<Role, CalendarDayAction[]> = {
  STUDENT: [
    {
      key: "student-mc",
      label: "Apply for Leave",
      description: "File an MC or personal leave covering this day.",
      href: "/student/application/mc/new",
      icon: FileCheck2,
      carriesDate: true,
    },
    {
      key: "student-reschedule",
      label: "Request Reschedule",
      description: "Move one of this day's classes to another session.",
      href: "/student/application/reschedule",
      icon: CalendarClock,
      carriesDate: true,
    },
  ],
  PARENT: [
    {
      key: "parent-mc",
      label: "Apply for Leave",
      description: "File an MC or personal leave for your child on this day.",
      href: "/parent/mc/new",
      icon: FileCheck2,
      carriesDate: true,
    },
    {
      key: "parent-pickup",
      label: "Pickup & Transport",
      description: "Arrange or change transport for this day.",
      href: "/parent/pickup",
      icon: Truck,
    },
  ],
  TUTOR: [
    {
      key: "tutor-mc",
      label: "Apply for Leave",
      description: "File an MC or personal leave covering this day.",
      href: "/tutor/application/mc/new",
      icon: FileCheck2,
      carriesDate: true,
    },
    {
      key: "tutor-replacements",
      label: "Replacement Classes",
      description: "Arrange a replacement for this day's classes.",
      href: "/tutor/replacements",
      icon: CalendarPlus,
    },
    {
      key: "tutor-cover",
      label: "Cover Board",
      description: "Offer or pick up cover for this day.",
      href: "/tutor/cover",
      icon: GraduationCap,
    },
    {
      key: "tutor-claims",
      label: "Claim",
      description: "Submit a claim dated on this day.",
      href: "/tutor/claims",
      icon: Banknote,
    },
  ],
  DRIVER: [
    {
      key: "driver-mc",
      label: "Apply for Leave",
      description: "File an MC or personal leave covering this day.",
      href: "/driver/mc/new",
      icon: FileCheck2,
      carriesDate: true,
    },
    {
      key: "driver-claims",
      label: "Claim",
      description: "Submit a claim dated on this day.",
      href: "/driver/claims",
      icon: Banknote,
    },
  ],
  ADMIN: [],
  SYSTEM_ADMIN: [],
};

export function calendarDayActions(role: Role): CalendarDayAction[] {
  return ACTIONS_BY_ROLE[role] ?? [];
}

export function calendarActionHref(action: CalendarDayAction, dateKey: string): string {
  if (!action.carriesDate) return action.href;
  return `${action.href}${action.href.includes("?") ? "&" : "?"}date=${dateKey}`;
}
