import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getChildren } from "@/services/queries/parent";
import { listMyMCApplications } from "@/services/queries/mc";
import { MCPanel } from "@/components/feature/MCPanel";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";

export default async function ParentMCPage() {
  const user = await requireRole(Role.PARENT);
  const children = await getChildren(user.id);

  if (children.length === 0) {
    return (
      <>
        <PageHeader title="MC Application" />
        <EmptyState
          title="No Children Linked to Your Account"
          description="Ask the center to link your child's account to yours before submitting an MC."
        />
      </>
    );
  }

  const applications = await listMyMCApplications(user.id);

  const nameById = new Map(
    children.map((child) => [child.studentId, child.name]),
  );

  return (
    <MCPanel
      applications={applications.map((application) => ({
        id: application.id,
        dateFrom: application.dateFrom,
        dateTo: application.dateTo,
        reason: application.reason,
        status: application.status,
        reviewNote: application.reviewNote,
        reviewedAt: application.reviewedAt,
        createdAt: application.createdAt,
        onBehalfOfName: application.onBehalfOfStudentId
          ? (nameById.get(application.onBehalfOfStudentId) ?? null)
          : null,
      }))}
      newHref="/parent/mc/new"
      description="Submit an MC on behalf of your child. Approved dates are marked excused on their attendance automatically."
      breadcrumb={<Breadcrumbs items={[{ label: "Application", href: "/parent/application" }, { label: "MC Application" }]} />}
    />
  );
}
