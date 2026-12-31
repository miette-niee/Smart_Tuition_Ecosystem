import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  CalendarPanel,
  resolveCalendarAnchor,
  resolveCalendarMode,
} from "@/components/feature/CalendarPanel";

export default async function AdminCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; date?: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { mode, date } = await searchParams;

  return (
    <>
      <PageHeader
        title="Calendar"
        description="All centre sessions, unpaid invoices, public holidays and closures."
      />
      <CalendarPanel
        mode={resolveCalendarMode(mode)}
        anchor={resolveCalendarAnchor(date)}
      />
    </>
  );
}
