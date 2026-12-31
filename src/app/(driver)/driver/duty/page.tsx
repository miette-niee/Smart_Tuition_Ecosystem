import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getDriver, getLastPing } from "@/services/queries/driver";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { DutyToggle } from "./DutyToggle";

export default async function DriverDutyPage() {
  const user = await requireRole(Role.DRIVER);
  const driver = await getDriver(user.id);
  const lastPing = await getLastPing(driver.id);

  return (
    <>
      <PageHeader
        title="On Duty"
        description="Share your location with the families on your routes while you are driving."
      />

      <Card>
        <CardHeader title="Duty Status" />
        <CardBody>
          <DutyToggle
            initialOnDuty={driver.onDuty}
            lastPingAt={lastPing?.timestamp ?? null}
          />
        </CardBody>
      </Card>
    </>
  );
}
