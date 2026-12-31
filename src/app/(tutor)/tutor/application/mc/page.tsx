import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { MCPanel } from "@/components/feature/MCPanel";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { toMCRow } from "@/services/mc";
import { listMyMCApplications } from "@/services/queries/mc";
import { getLeaveBalances } from "@/services/queries/leave";

export default async function TutorMCPage() {
  const user = await requireRole(Role.TUTOR);

  const [applications, balances] = await Promise.all([
    listMyMCApplications(user.id),
    getLeaveBalances(user.id),
  ]);

  return (
    <MCPanel
      applications={applications.map((application) => toMCRow(application))}
      newHref="/tutor/application/mc/new"
      detailHrefBase="/tutor/application/mc"
      balances={balances}
      description="An admin reviews this. Leave is only approved once every affected class has a stand-in, so expect a wait if yours are hard to cover."
      breadcrumb={<Breadcrumbs items={[{ label: "Application", href: "/tutor/application" }, { label: "MC Application" }]} />}
    />
  );
}
