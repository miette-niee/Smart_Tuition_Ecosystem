import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listHolidays } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { HolidaysCard } from "../HolidaysCard";
import { AddHolidayButton } from "../AddHolidayButton";

export default async function HolidaysSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const holidays = await listHolidays();

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Holidays" }]} />
        }
        title="Holidays"
        description="Center-wide closed dates — Sundays are already closed by rule. Replacement classes can't be proposed for any date on this list."
      />

      <Card>
        <CardHeader title="Holidays" action={<AddHolidayButton />} />
        <CardBody>
          <HolidaysCard holidays={holidays} />
        </CardBody>
      </Card>
    </>
  );
}
