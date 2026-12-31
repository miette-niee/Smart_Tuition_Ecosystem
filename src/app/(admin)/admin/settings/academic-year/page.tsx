import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getRolloverStatus } from "@/services/rollover";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { AcademicYearCard } from "../AcademicYearCard";

export default async function AcademicYearSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const rollover = await getRolloverStatus();

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Academic Year" }]} />
        }
        title="Academic Year"
        description="One Standard is one year of study. Runs automatically on 31 December; use this if it hasn't."
      />

      <Card>
        <CardHeader title="Academic Year" />
        <CardBody>
          <AcademicYearCard status={rollover} />
        </CardBody>
      </Card>
    </>
  );
}
