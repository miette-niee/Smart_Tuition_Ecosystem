import Link from "next/link";
import {
  Banknote,
  Bot,
  Building2,
  CalendarDays,
  CalendarRange,
  FileText,
  Palette,
  ListChecks,
  MicOff,
  PanelLeft,
  Settings as SettingsIcon,
  Sparkles,
  TriangleAlert,
  UserCircle,
} from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { APPEARANCE_SETTINGS_CARD } from "@/components/feature/HighlightSettings";

const PROFILE_CARD = {
  href: "/admin/settings/profile",
  icon: UserCircle,
  title: "Profile Information",
  description: "Update your own contact, emergency contact and medical details.",
} as const;

const HIGHLIGHT_CARD = {
  href: "/admin/settings/appearance",
  icon: Palette,
  ...APPEARANCE_SETTINGS_CARD,
} as const;

const SYSTEM_SETTINGS_TYPES = [
  {
    href: "/admin/settings/center",
    icon: SettingsIcon,
    title: "Center Settings",
    description: "Center name, contact details, geofenced check-in and fee defaults.",
  },
  {
    href: "/admin/settings/invoice",
    icon: FileText,
    title: "Invoice",
    description: "What appears on the invoice/receipt PDF, and admin-configurable charges.",
  },
  {
    href: "/admin/settings/payroll",
    icon: Banknote,
    title: "Payroll",
    description: "Upload your own Word design for the payslip PDF.",
  },
  {
    href: "/admin/settings/subjects",
    icon: Sparkles,
    title: "Subjects",
    description: "Subject fees by Standard, and their syllabus/description.",
  },
  {
    href: "/admin/settings/rooms",
    icon: Building2,
    title: "Rooms",
    description: "Rooms a tutor's Edit Class dialog picks from, with seat counts.",
  },
  {
    href: "/admin/settings/academic-year",
    icon: CalendarRange,
    title: "Academic Year",
    description: "Runs automatically on 31 December; use this if it hasn't.",
  },
  {
    href: "/admin/settings/holidays",
    icon: CalendarDays,
    title: "Holidays",
    description: "Center-wide closed dates. Replacement classes can't be proposed on these.",
  },
  {
    href: "/admin/settings/dropdowns",
    icon: ListChecks,
    title: "Dropdown Options",
    description: "Standards, relationship types, payment methods, MC categories, gender.",
  },
] as const;

const MAINTENANCE_CARD = {
  href: "/admin/settings/maintenance",
  icon: TriangleAlert,
  title: "Maintenance Banner",
  description: "A bar every signed-in user sees at the top of every page, on or off in one click.",
} as const;

const SIDEBAR_CARD = {
  href: "/admin/settings/sidebar",
  icon: PanelLeft,
  title: "Sidebar by Role",
  description: "Choose which pages each role sees in their sidebar.",
} as const;

const MODERATION_CARD = {
  href: "/admin/settings/moderation",
  icon: MicOff,
  title: "Auto-Moderation",
  description: "Banned words get censored automatically, with escalating mutes for repeat offenders.",
} as const;

const AI_CARD = {
  href: "/admin/settings/ai",
  icon: Bot,
  title: "AI",
  description: "The default model every AI feature uses, and who's allowed to use one.",
} as const;

export default async function AdminSettingsPage() {
  const user = await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const isSystemAdmin = user.role === Role.SYSTEM_ADMIN;
  const settingsTypes = isSystemAdmin
    ? [PROFILE_CARD, HIGHLIGHT_CARD, ...SYSTEM_SETTINGS_TYPES, SIDEBAR_CARD, MODERATION_CARD, MAINTENANCE_CARD, AI_CARD]
    : [PROFILE_CARD, HIGHLIGHT_CARD, ...SYSTEM_SETTINGS_TYPES, MODERATION_CARD];

  return (
    <>
      <PageHeader title="Settings" description="Everything center-wide, in one place." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {settingsTypes.map((type) => (
          <Link key={type.title} href={type.href}>
            <Card className="h-full transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop">
              <CardBody className="flex h-full flex-col gap-2">
                <div className="flex items-center gap-2">
                  <type.icon className="h-5 w-5 shrink-0 text-secondary" aria-hidden />
                  <p className="text-sm font-medium text-primary">{type.title}</p>
                </div>
                <p className="text-sm text-secondary">{type.description}</p>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
