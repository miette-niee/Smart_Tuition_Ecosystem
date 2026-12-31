import { notFound } from "next/navigation";
import { Calendar, Clock, Paperclip } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getHomeworkDetailForTutor,
  getStudentName,
  getTutorId,
} from "@/services/queries/tutor";
import { BackButton } from "@/components/ui/BackButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatDate, formatDateTime, relativeDateTimeLabel } from "@/lib/format";
import { HomeworkCommentComposer } from "@/app/(student)/student/classes/[courseOfferingId]/classwork/[homeworkId]/HomeworkCommentComposer";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { GradeHomeworkForm } from "./GradeHomeworkForm";

export default async function TutorHomeworkGradingPage({
  params,
}: {
  params: Promise<{ homeworkId: string; studentId: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { homeworkId, studentId } = await params;

  const detail = await getHomeworkDetailForTutor(tutorId, homeworkId, studentId);
  if (!detail) notFound();

  const submission = detail.submissions[0];
  if (!submission) notFound();

  const studentName = submission.student.user.name ?? (await getStudentName(studentId));
  const attachments = submission.attachments;

  return (
    <>
      <PageHeader
        back={
          <BackButton label={detail.title} fallbackHref={`/tutor/homework/${homeworkId}`} />
        }
        title={detail.title}
        description={`${studentName} · ${detail.courseOffering.subject.name}`}
      />

      <div className="grid gap-6 md:grid-cols-3">
        <div className="flex flex-col gap-4 md:col-span-2">
          <div className="rounded-lg border border-border p-4">
            <p className="flex items-center gap-1 text-sm text-secondary">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Due {formatDate(detail.dueDate)}
              {detail.maxScore != null && ` · ${detail.maxScore} points`}
            </p>
            {detail.description && (
              <p className="mt-3 text-sm whitespace-pre-line text-primary">
                {detail.description}
              </p>
            )}
            {detail.materials.map((material) => (
              <a
                key={material.id}
                href={material.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-primary transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
              >
                <Paperclip className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                {material.title ?? material.fileName}
              </a>
            ))}
          </div>

          <div className="rounded-lg border border-border">
            <div className="flex items-center justify-between gap-3 rounded-t-lg border-b border-border bg-header px-4 py-3.5">
              <p className="text-base font-semibold text-primary">
                {studentName}&rsquo;s work
              </p>
              <Badge tone={submission.status === "SUBMITTED" ? "success" : "warning"}>
                {submission.status === "SUBMITTED" ? "Turned in" : "Draft"}
              </Badge>
            </div>
            <div className="flex flex-col gap-3 p-4">
              {submission.submittedAt && (
                <p className="flex items-center gap-1 text-xs text-secondary">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Submitted {formatDateTime(submission.submittedAt)}
                </p>
              )}
              {submission.note && (
                <p className="text-sm whitespace-pre-line text-primary">{submission.note}</p>
              )}
              {attachments.length === 0 ? (
                <p className="text-sm text-secondary">No file attached.</p>
              ) : (
                <AttachmentTiles attachments={attachments} />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-lg border border-border p-5">
            <p className="text-base font-semibold text-primary">Private Comments</p>
            {detail.comments.length === 0 ? (
              <p className="text-sm text-secondary">
                Nothing from {studentName} yet.
              </p>
            ) : (
              detail.comments.map((comment) => (
                <div key={comment.id} className="text-sm">
                  <p className="font-medium text-primary">
                    {comment.authorName}
                    <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-secondary">
                      <Clock className="h-3 w-3 shrink-0" aria-hidden />
                      {relativeDateTimeLabel(comment.createdAt)}
                    </span>
                  </p>
                  {comment.body && <p className="mt-1.5 text-primary">{comment.body}</p>}
                  {comment.attachmentUrl && (
                    <div className="mt-2">
                      <AttachmentTiles
                        attachments={[
                          {
                            id: comment.id,
                            url: comment.attachmentUrl,
                            fileName: comment.attachmentUrl.split("/").pop() ?? "attachment",
                          },
                        ]}
                      />
                    </div>
                  )}
                </div>
              ))
            )}
            <HomeworkCommentComposer homeworkId={detail.id} studentId={studentId} />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Card>
            <CardHeader title="Grade" />
            <CardBody>
              <GradeHomeworkForm
                submissionId={submission.id}
                maxScore={detail.maxScore}
                score={submission.score}
                feedback={submission.feedback}
              />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
