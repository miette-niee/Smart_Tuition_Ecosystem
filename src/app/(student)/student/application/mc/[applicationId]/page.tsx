import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorMCApplicationDetail } from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/feature/ActionForm";
import { ApplicationStepper } from "@/components/feature/ApplicationStepper";
import { withdrawMCApplication } from "@/services/actions/mc";
import { buildApplicationLog, formatDate, humanise, requestTone } from "@/lib/format";

export default async function StudentMCApplicationDetailPage({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const { applicationId } = await params;

  const application = await getTutorMCApplicationDetail(user.id, applicationId);
  if (!application) notFound();

  const dateRange = `${formatDate(application.dateFrom)} – ${formatDate(application.dateTo)}`;
  const typeLabel = application.leaveType?.label ?? application.category?.label ?? "This application";
  const log = buildApplicationLog({
    typeLabel,
    status: application.status,
    appliedOn: application.createdAt,
    reviewedOn: application.reviewedAt,
    reviewerName: application.reviewedBy?.name ?? null,
  });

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
        } title={dateRange} description="Where this MC application stands." />

      <Card>
        <CardBody className="flex flex-col gap-4">
          <div className="overflow-x-auto">
            <ApplicationStepper status={application.status} appliedOn={application.createdAt} />
          </div>

          <ul className="flex flex-col gap-1.5 border-t border-border pt-3 text-sm text-secondary">
            {log.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
            {application.autoRejected && (
              <li>Automatically rejected — nobody acted before the requested date arrived.</li>
            )}
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Details" />
        <CardBody className="flex flex-col gap-3 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Status</span>
            <Badge tone={requestTone[application.status]}>{humanise(application.status)}</Badge>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Dates</span>
            <span className="inline-flex items-center gap-1 text-primary">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {dateRange}
              {application.dayPart !== "FULL" ? ` · ${application.dayPart} only` : ""}
            </span>
          </div>
          {(application.leaveType?.label || application.category?.label) && (
            <div className="flex justify-between gap-3">
              <span className="text-secondary">Type of Leave</span>
              <span className="text-primary">
                {application.leaveType?.label ?? application.category?.label}
              </span>
            </div>
          )}
          {application.daysDeducted !== null && (
            <div className="flex justify-between gap-3">
              <span className="text-secondary">Days Deducted</span>
              <span className="text-primary">{application.daysDeducted}</span>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Submitted on</span>
            <span className="inline-flex items-center gap-1 text-primary">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {formatDate(application.createdAt)}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-secondary">Reason</span>
            <span className="text-right text-primary">{application.reason}</span>
          </div>

          {application.reviewNote && (
            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {application.status === "REJECTED" ? "Reason for Rejection" : "Admin Remarks"}
              </span>
              <span className="text-right text-primary">{application.reviewNote}</span>
            </div>
          )}
        </CardBody>
      </Card>

      {application.status === "PENDING" && (
        <div className="flex justify-end">
          <ActionButton
            action={withdrawMCApplication}
            fields={{ id: application.id }}
            label="Withdraw"
            icon="undo"
            variant="danger"
            confirm="Withdraw this MC application?"
          />
        </div>
      )}
    </>
  );
}
