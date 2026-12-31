import Link from "next/link";
import { Calendar, GraduationCap } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorSubjects, getTutorTeachingRequests } from "@/services/queries/tutor";
import { listSubjects } from "@/services/queries/common";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { formatDate, humanise, requestTone } from "@/lib/format";
import { ApplyTeachingRequestForm } from "./ApplyTeachingRequestForm";

export default async function ApplySubjectPage() {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);

  const [allSubjects, assigned, requests] = await Promise.all([
    listSubjects(),
    getTutorSubjects(tutorId),
    getTutorTeachingRequests(tutorId),
  ]);

  const assignedIds = new Set(assigned.map((subject) => subject.id));
  const pendingIds = new Set(
    requests.filter((request) => request.status === "PENDING").map((request) => request.subjectId),
  );
  const availableSubjects = allSubjects.filter(
    (subject) => !assignedIds.has(subject.id) && !pendingIds.has(subject.id),
  );

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[
              { label: "Application", href: "/tutor/application" },
              { label: "Teaching New Subject" },
            ]}
          />
        }
        title="Apply to Teach a New Subject"
        description="An admin reviews this. Once approved, the subject appears on your New Class form."
      />

      <ApplyTeachingRequestForm
        subjects={availableSubjects.map((subject) => ({
          id: subject.id,
          name: subject.name,
          gradeLevelId: subject.gradeLevel.id,
          gradeLevelLabel: subject.gradeLevel.label,
        }))}
      />

      <Card>
        <CardHeader title="Your Requests" />
        <CardBody>
          {requests.length === 0 ? (
            <EmptyState
              title="No Requests Yet"
              description="Anything you apply for above shows up here."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {requests.map((request) => (
                <li key={request.id}>
                  <Link
                    href={`/tutor/application/subject/${request.id}`}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-primary">
                          {request.subject.name}
                        </p>
                        <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                          <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                          {request.subject.gradeLevel.label}
                        </span>
                        <Badge tone={requestTone[request.status]}>
                          {humanise(request.status)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-secondary">{request.reason}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-secondary">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatDate(request.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  );
}
