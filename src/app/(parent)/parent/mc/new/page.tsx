import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getChildren } from "@/services/queries/parent";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { MCApplicationForm } from "@/components/feature/MCApplicationForm";
import { resolveDateParam } from "@/lib/dateParam";
import { listUpcomingClosedDates } from "@/services/leave/closures";

export default async function NewParentMCPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await requireRole(Role.PARENT);
  const initialDate = resolveDateParam((await searchParams).date);
  const [children, closedDates] = await Promise.all([
    getChildren(user.id),
    listUpcomingClosedDates(),
  ]);

  if (children.length === 0) {
    return (
      <>
        <PageHeader title="New MC Application" />
        <EmptyState
          title="No Children Linked to Your Account"
          description="Ask the center to link your child's account to yours before submitting an MC."
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/parent/mc"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            MC Application
          </Link>
        }
        title="New MC Application"
        description="Approved dates are marked excused on your child's attendance automatically."
      />

      <MCApplicationForm
        returnTo="/parent/mc"
        initialDate={initialDate}
        closedDates={closedDates}
        childOptions={children.map((child) => ({
          value: child.studentId,
          label: `${child.name} · ${child.gradeLevel}`,
        }))}
      />
    </>
  );
}
