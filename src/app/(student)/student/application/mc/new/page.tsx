import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { MCApplicationForm } from "@/components/feature/MCApplicationForm";
import { resolveDateParam } from "@/lib/dateParam";
import { listUpcomingClosedDates } from "@/services/leave/closures";

export default async function NewStudentMCPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  await requireRole(Role.STUDENT);
  const initialDate = resolveDateParam((await searchParams).date);
  const closedDates = await listUpcomingClosedDates();

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/student/application/mc"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            MC Application
          </Link>
        }
        title="New MC Application"
        description="Approved dates are marked excused on your attendance automatically. Fees are not adjusted."
      />

      <MCApplicationForm
        returnTo="/student/application/mc"
        initialDate={initialDate}
        closedDates={closedDates}
      />
    </>
  );
}
