import { Clock, GraduationCap, Mail } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getClassesForStudent,
  getPendingInvitesForStudent,
  getStudentId,
} from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { MarkAttendanceByCodeButton } from "@/components/feature/MarkAttendanceByCodeButton";
import { ClassesStatusFilter } from "@/components/feature/ClassesStatusFilter";
import { StudentClassesGrid } from "./StudentClassesGrid";
import { acceptClassInvite, declineClassInvite } from "@/services/actions/classParticipants";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";

export default async function StudentClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const { status: rawStatus } = await searchParams;
  const status: "active" | "archived" = rawStatus === "archived" ? "archived" : "active";
  const [classes, invites] = await Promise.all([
    getClassesForStudent(studentId, status),
    status === "active" ? getPendingInvitesForStudent(studentId) : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title="Classes"
        description="Every class you're enrolled in — open one for its stream, classwork, classmates and attendance."
        action={<MarkAttendanceByCodeButton />}
      />

      <ClassesStatusFilter status={status} />

      {invites.length > 0 && (
        <Card>
          <CardHeader
            title="Invitations"
            description={`Your tutor invited you to join ${invites.length === 1 ? "this class" : "these classes"}.`}
          />
          <CardBody>
            <ul className="flex flex-col gap-2">
              {invites.map((invite) => (
                <li
                  key={invite.courseOfferingId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                      <Mail className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                      {courseOfferingDisplayName(invite.name, invite.subjectName)}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                        {invite.gradeLevel}
                      </span>
                      · {invite.tutorName} ·{" "}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {DAY_NAMES[invite.dayOfWeek]}{" "}
                        {formatTimeRange(invite.startTime, invite.endTime)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      action={declineClassInvite}
                      fields={{ courseOfferingId: invite.courseOfferingId }}
                      label="Decline"
                      variant="ghostDanger"
                      confirm="Decline this invitation?"
                    />
                    <ActionButton
                      action={acceptClassInvite}
                      fields={{ courseOfferingId: invite.courseOfferingId }}
                      label="Accept"
                      variant="success"
                    />
                  </div>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {classes.length === 0 ? (
        <EmptyState
          title={status === "archived" ? "Nothing Archived" : "No Classes Yet"}
          description={
            status === "archived"
              ? "A class your tutor archives while you're enrolled shows up here."
              : "Enrol in a subject to see it here."
          }
        />
      ) : (
        <StudentClassesGrid
          classes={classes}
          archived={status === "archived"}
          reorderable={status === "active"}
        />
      )}
    </>
  );
}
