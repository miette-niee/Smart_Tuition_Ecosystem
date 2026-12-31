import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listStaffAttendance } from "@/services/queries/staffAttendance";
import { pageMeta, parseTableParams, type RawSearchParams } from "@/services/queries/table";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StaffAttendanceTable } from "./StaffAttendanceTable";

export default async function AdminStaffAttendancePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const raw = await searchParams;
  const params = parseTableParams(raw, { filterKeys: ["role"] });

  const { rows, total } = await listStaffAttendance(params);

  return (
    <>
      <PageHeader
        title="Staff Attendance"
        description="Daily clock-in and clock-out for admin, tutor and driver accounts."
      />

      <Card>
        <CardHeader
          title="Timesheet"
          description="Geofenced — everyone clocks in from their own dashboard."
        />
        <CardBody>
          <StaffAttendanceTable rows={rows} meta={pageMeta(params, total)} />
        </CardBody>
      </Card>
    </>
  );
}
