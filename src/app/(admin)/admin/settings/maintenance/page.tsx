import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { MaintenanceBannerForm } from "../MaintenanceBannerForm";

export default async function MaintenanceBannerPage() {
  await requireRole(Role.SYSTEM_ADMIN);

  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: ["maintenance_banner_active", "maintenance_banner_message"] } },
  });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Maintenance Banner" }]} />
        }
        title="Maintenance Banner"
        description="A bar every signed-in user sees at the top of every page, on or off in one click."
      />

      <Card>
        <CardHeader title="Maintenance Banner" />
        <CardBody>
          <MaintenanceBannerForm
            active={byKey.get("maintenance_banner_active") === "true"}
            message={byKey.get("maintenance_banner_message") ?? ""}
          />
        </CardBody>
      </Card>
    </>
  );
}
