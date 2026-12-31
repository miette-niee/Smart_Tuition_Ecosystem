import Link from "next/link";
import { Palette } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { APPEARANCE_SETTINGS_CARD } from "@/components/feature/HighlightSettings";

const SETTINGS_TYPES = [
  { href: "/parent/settings/appearance", icon: Palette, ...APPEARANCE_SETTINGS_CARD },
] as const;

export default async function ParentSettingsPage() {
  await requireRole(Role.PARENT);

  return (
    <>
      <PageHeader title="Settings" description="Your own preferences, in one place." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SETTINGS_TYPES.map((type) => (
          <Link key={type.title} href={type.href}>
            <Card className="h-full transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop">
              <CardBody className="flex h-full flex-col gap-2">
                <type.icon className="h-5 w-5 text-secondary" aria-hidden />
                <p className="text-sm font-medium text-primary">{type.title}</p>
                <p className="text-sm text-secondary">{type.description}</p>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
