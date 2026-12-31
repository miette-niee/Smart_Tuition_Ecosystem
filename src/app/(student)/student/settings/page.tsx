import Link from "next/link";
import { ListOrdered, UserCircle, Palette } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { APPEARANCE_SETTINGS_CARD } from "@/components/feature/HighlightSettings";

const SETTINGS_TYPES = [
  {
    href: "/student/settings/profile",
    icon: UserCircle,
    title: "Profile Information",
    description: "Update your own contact and emergency details.",
  },
  {
    href: "/student/settings/sidebar-order",
    icon: ListOrdered,
    title: "Sidebar Order",
    description: "Rearrange your own side menu — drag items into the order you want.",
  },
  {
    href: "/student/settings/appearance",
    icon: Palette,
    ...APPEARANCE_SETTINGS_CARD,
  },
] as const;

export default async function StudentSettingsPage() {
  await requireRole(Role.STUDENT);

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your own preferences, in one place."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SETTINGS_TYPES.map((type) => (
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
