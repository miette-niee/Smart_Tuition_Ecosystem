import { Clock, User } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getReschedulableSession,
  getStudentId,
} from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { BackButton } from "@/components/ui/BackButton";
import { formatDate, formatTimeRange } from "@/lib/format";
import { RescheduleForm } from "./RescheduleForm";

export default async function ReschedulePage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const { sessionId } = await params;

  const data = await getReschedulableSession(studentId, sessionId);

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back" fallbackHref="/student/timetable" />
        }
        title="Request a Reschedule"
        description="Can't make this one class? Pick another session to attend instead — an admin signs off before it's confirmed."
      />

      {!data ? (
        <Card>
          <CardBody>
            <EmptyState
              title="That Class Can't Be Rescheduled"
              description="It may already have happened, been cancelled, or belong to someone else."
            />
          </CardBody>
        </Card>
      ) : (
        <>
          <Card>
            <CardBody>
              <p className="text-sm text-secondary">Currently scheduled</p>
              <p className="mt-1 text-base font-medium text-primary">
                {data.session.subjectName}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                <MetaItem icon={User}>{data.session.tutorName}</MetaItem>
                <MetaItem icon={Clock}>
                  {formatDate(data.session.date)}{" "}
                  {formatTimeRange(data.session.startTime, data.session.endTime)}
                </MetaItem>
              </div>
            </CardBody>
          </Card>

          <RescheduleForm
            sessionId={sessionId}
            slots={data.slots}
            crossTutorOffered={data.crossTutorOffered}
          />
        </>
      )}
    </>
  );
}
