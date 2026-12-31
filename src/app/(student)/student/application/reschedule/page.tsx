import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getMissedSessionsForStudent,
  getStudentId,
  getUpcomingSessionsForStudent,
} from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { resolveDateParam } from "@/lib/dateParam";
import { ReschedulePicker, type PickableSession } from "./ReschedulePicker";

type StudentSession = Awaited<ReturnType<typeof getUpcomingSessionsForStudent>>[number];

function toPickable(session: StudentSession): PickableSession {
  return {
    id: session.id,
    date: session.date,
    startTime: session.startTime,
    endTime: session.endTime,
    subjectName: session.courseOffering.subject.name,
    gradeLevel: session.courseOffering.subject.gradeLevel.label,
    roomName: session.room?.name ?? session.courseOffering.room?.name ?? null,
  };
}

export default async function StudentReschedulePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const focusDate = resolveDateParam((await searchParams).date);
  const studentId = await getStudentId(user.id);

  const [upcoming, missed] = await Promise.all([
    getUpcomingSessionsForStudent(studentId),
    getMissedSessionsForStudent(studentId),
  ]);

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[{ label: "Application", href: "/student/application" }, { label: "Reschedule Class" }]}
          />
        }
        title="Reschedule Class"
        description="Pick a class to move to a different session with the same tutor."
      />

      <ReschedulePicker
        upcoming={upcoming.map(toPickable)}
        missed={missed.map(toPickable)}
        focusDate={focusDate}
      />
    </>
  );
}
