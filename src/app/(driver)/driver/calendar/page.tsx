import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  CalendarPanel,
  resolveCalendarAnchor,
  resolveCalendarMode,
} from "@/components/feature/CalendarPanel";

export default async function DriverCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; date?: string }>;
}) {
  await requireRole(Role.DRIVER);
  const { mode, date } = await searchParams;

  return (
    <>
      <PageHeader
        title="Calendar"
        description="Public holidays, centre closures and your approved leave."
      />
      <CalendarPanel
        mode={resolveCalendarMode(mode)}
        anchor={resolveCalendarAnchor(date)}
      />
    </>
  );
}
