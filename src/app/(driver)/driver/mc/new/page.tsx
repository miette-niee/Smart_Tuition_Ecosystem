import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { MCApplicationForm } from "@/components/feature/MCApplicationForm";
import { resolveDateParam } from "@/lib/dateParam";
import { listUpcomingClosedDates } from "@/services/leave/closures";
import { getLeaveBalances, leaveTypeOptions } from "@/services/queries/leave";

export default async function NewDriverMCPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await requireRole(Role.DRIVER);
  const initialDate = resolveDateParam((await searchParams).date);
  const [balances, closedDates] = await Promise.all([
    getLeaveBalances(user.id),
    listUpcomingClosedDates(),
  ]);

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/driver/mc"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            MC Application
          </Link>
        }
        title="New Leave Application"
        description="File this as early as you can — your routes need another driver before it can be approved."
      />

      <MCApplicationForm
        returnTo="/driver/mc"
        initialDate={initialDate}
        closedDates={closedDates}
        leaveTypeOptions={leaveTypeOptions(balances)}
      />
    </>
  );
}
