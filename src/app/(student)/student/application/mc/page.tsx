import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { MCPanel } from "@/components/feature/MCPanel";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { toMCRow } from "@/services/mc";
import { listMyMCApplications } from "@/services/queries/mc";

export default async function StudentMCPage() {
  const user = await requireRole(Role.STUDENT);

  const applications = await listMyMCApplications(user.id);

  return (
    <MCPanel
      applications={applications.map((application) => toMCRow(application))}
      newHref="/student/application/mc/new"
      detailHrefBase="/student/application/mc"
      description="Approved dates are marked excused on your attendance automatically. Fees are not adjusted — contact the center if you need an adjustment."
      breadcrumb={<Breadcrumbs items={[{ label: "Application", href: "/student/application" }, { label: "MC Application" }]} />}
    />
  );
}
