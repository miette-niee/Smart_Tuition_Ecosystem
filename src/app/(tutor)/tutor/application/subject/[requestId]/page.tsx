import { notFound } from "next/navigation";
import { Calendar, GraduationCap } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTeachingRequestDetail, getTutorId } from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ApplicationStepper } from "@/components/feature/ApplicationStepper";
import { buildApplicationLog, formatDate, humanise, requestTone } from "@/lib/format";
import { UnsubmitRequestButton } from "./UnsubmitRequestButton";

export default async function TeachingRequestDetailPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { requestId } = await params;

  const request = await getTeachingRequestDetail(tutorId, requestId);
  if (!request) notFound();

  const log = buildApplicationLog({
    typeLabel: request.subject.name,
    status: request.status,
    appliedOn: request.createdAt,
    reviewedOn: request.reviewedAt,
    reviewerName: request.reviewedBy?.name ?? null,
  });

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[
              { label: "Application", href: "/tutor/application" },
              { label: "Teaching New Subject", href: "/tutor/application/subject" },
              { label: `${request.subject.name} — ${request.subject.gradeLevel.label}` },
            ]}
          />
        }
        title={`${request.subject.name} — ${request.subject.gradeLevel.label}`}
        description="Where this teaching request stands."
        action={<Badge tone={requestTone[request.status]}>{humanise(request.status)}</Badge>}
      />

      <Card>
        <CardBody className="flex flex-col gap-4">
          <div className="overflow-x-auto">
            <ApplicationStepper status={request.status} appliedOn={request.createdAt} />
          </div>

          <ul className="flex flex-col gap-1.5 border-t border-border pt-3 text-sm text-secondary">
            {log.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Details" />
        <CardBody className="flex flex-col gap-3 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Status</span>
            <Badge tone={requestTone[request.status]}>{humanise(request.status)}</Badge>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Standard</span>
            <span className="inline-flex items-center gap-1.5 text-primary">
              <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
              {request.subject.gradeLevel.label}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Subject</span>
            <span className="text-primary">{request.subject.name}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Submitted on</span>
            <span className="inline-flex items-center gap-1 text-primary">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {formatDate(request.createdAt)}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Reason</span>
            <span className="text-right text-primary">{request.reason}</span>
          </div>

          {request.reviewNote && (
            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {request.status === "REJECTED" ? "Reason for Rejection" : "Admin Remarks"}
              </span>
              <span className="text-right text-primary">{request.reviewNote}</span>
            </div>
          )}

          {request.status === "APPROVED" && (
            <p className="rounded-md border border-border bg-surface p-2 text-secondary">
              Approved — pay for this subject is set separately. Check with HR/Admin for the rate.
            </p>
          )}
        </CardBody>
      </Card>

      {request.status === "PENDING" && (
        <div className="flex justify-end">
          <UnsubmitRequestButton requestId={request.id} />
        </div>
      )}
    </>
  );
}
