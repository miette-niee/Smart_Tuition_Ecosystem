import { HOME_FOR_ROLE, requireRole } from "@/middleware/auth/guards";
import { getNotifications } from "@/services/queries/common";
import { readSidebarOrder } from "@/services/people/profile";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { ReportForm } from "@/components/feature/ReportForm";
import { Role } from "@prisma/client";

export default async function ReportPage() {
  const user = await requireRole(
    Role.STUDENT,
    Role.TUTOR,
    Role.ADMIN,
    Role.PARENT,
    Role.DRIVER,
    Role.SYSTEM_ADMIN,
  );

  const [notifications, sidebarOrder] = await Promise.all([
    getNotifications(user),
    readSidebarOrder(user.id),
  ]);

  return (
    <AppShell
      role={user.role}
      name={user.name}
      email={user.email}
      notifications={notifications}
      sidebarOrder={sidebarOrder}
    >
      <PageHeader
        title="Report a Problem"
        description="Something wrong with the app? Tell us what happened — this goes straight to the team."
      />

      <Card>
        <CardBody>
          <ReportForm returnTo={HOME_FOR_ROLE[user.role]} />
        </CardBody>
      </Card>
    </AppShell>
  );
}
