import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { MCPanel } from "@/components/feature/MCPanel";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { toMCRow } from "@/services/mc";
import { listMyMCApplications } from "@/services/queries/mc";
import { getLeaveBalances } from "@/services/queries/leave";

export default async function DriverMCPage() {
  const user = await requireRole(Role.DRIVER);

  const [applications, balances] = await Promise.all([
    listMyMCApplications(user.id),
    getLeaveBalances(user.id),
  ]);

  return (
    <MCPanel
      applications={applications.map((application) => toMCRow(application))}
      newHref="/driver/mc/new"
      balances={balances}
      description="Tell the center in advance when you cannot drive, so they can arrange cover for your routes."
      breadcrumb={<Breadcrumbs items={[{ label: "Application", href: "/driver/application" }, { label: "MC Application" }]} />}
    />
  );
}
