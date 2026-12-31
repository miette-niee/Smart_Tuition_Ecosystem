import { Role } from "@prisma/client";
import { ArrowRight, Calendar, Clock } from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import { getReschedulableSessions, getTutorId, getTutorReplacements } from "@/services/queries/tutor";
import { listRooms } from "@/services/queries/common";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatTimeRange, humanise, requestTone } from "@/lib/format";
import { ReplacementForm } from "./ReplacementForm";

export default async function TutorReplacementsPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { session: initialSessionId } = await searchParams;

  const [requests, sessions, rooms] = await Promise.all([
    getTutorReplacements(tutorId),
    getReschedulableSessions(tutorId),
    listRooms(),
  ]);

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[{ label: "Application", href: "/tutor/application" }, { label: "Replacement Classes" }]}
          />
        }
        title="Replacement Classes"
        description="Pick a class from your timetable, propose a new date and time, and an admin gives the final sign-off."
      />

      <ReplacementForm
        sessions={sessions}
        rooms={rooms.map((room) => ({ name: room.name, capacity: room.capacity }))}
        initialSessionId={initialSessionId}
      />

      <Card>
        <CardHeader title="Requests" />
        <CardBody>
          {requests.length === 0 ? (
            <EmptyState
              title="No Replacement Requests"
              description="Raise one when a class needs to move to a different date."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {requests.map((request) => (
                <li
                  key={request.id}
                  className="rounded-lg border border-border p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary">
                        {request.originalSession.courseOffering.subject.name}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1 text-sm text-secondary">
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {formatDate(request.originalSession.date)}
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {formatTimeRange(
                          request.originalSession.startTime,
                          request.originalSession.endTime,
                        )}
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {formatDate(request.proposedDate)}
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {formatTimeRange(
                          request.proposedStartTime,
                          request.proposedEndTime,
                        )}
                      </p>
                      <p className="mt-1 text-xs text-secondary">
                        Requested by {request.requestedBy.name}
                        {request.reason ? ` · ${request.reason}` : ""}
                      </p>
                    </div>
                    <Badge tone={requestTone[request.status]}>
                      {humanise(request.status)}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  );
}
