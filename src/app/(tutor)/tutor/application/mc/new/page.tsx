import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { MCApplicationForm } from "@/components/feature/MCApplicationForm";
import { resolveDateParam } from "@/lib/dateParam";
import { listUpcomingClosedDates } from "@/services/leave/closures";
import { getLeaveBalances, leaveTypeOptions } from "@/services/queries/leave";

export default async function NewTutorMCPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const initialDate = resolveDateParam((await searchParams).date);
  const [balances, closedDates] = await Promise.all([
    getLeaveBalances(user.id),
    listUpcomingClosedDates(),
  ]);

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[
              { label: "Application", href: "/tutor/application" },
              { label: "MC Application", href: "/tutor/application/mc" },
              { label: "New Leave Application" },
            ]}
          />
        }
        title="New Leave Application"
        description="An admin reviews this. Classes you would have taught need a stand-in before it can be approved."
      />

      <MCApplicationForm
        returnTo="/tutor/application/mc"
        initialDate={initialDate}
        closedDates={closedDates}
        leaveTypeOptions={leaveTypeOptions(balances)}
      />
    </>
  );
}
