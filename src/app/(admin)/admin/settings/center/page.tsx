import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getSettings } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { CenterSettingsForm } from "../CenterSettingsForm";

export default async function CenterSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const { settings } = await getSettings();
  const byKey = new Map(settings.map((setting) => [setting.key, setting.value]));

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Center Settings" }]} />
        }
        title="Center Settings"
        description="One Save for everything below — it stays disabled until something actually changes."
      />

      <Card>
        <CardHeader title="Center Settings" />
        <CardBody>
          <CenterSettingsForm values={Object.fromEntries(byKey)} />
        </CardBody>
      </Card>
    </>
  );
}
