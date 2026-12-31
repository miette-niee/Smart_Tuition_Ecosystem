import Link from "next/link";
import { ArrowLeft, Clock, Paperclip } from "lucide-react";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getHomeworkDetailForParent, resolveSelectedChild } from "@/services/queries/parent";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { formatDate, formatDateTime, relativeDateTimeLabel } from "@/lib/format";

export default async function ParentHomeworkDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ homeworkId: string }>;
  searchParams: Promise<{ child?: string }>;
}) {
  const user = await requireRole(Role.PARENT);
  const { homeworkId } = await params;
  const { child } = await searchParams;
  const { selected } = await resolveSelectedChild(user.id, child);
  if (!selected) notFound();

  const item = await getHomeworkDetailForParent(selected.studentId, homeworkId);
  if (!item) notFound();

  const submission = item.submissions[0];
  const submitted = submission?.status === "SUBMITTED";
  const attachments = submission?.attachments ?? [];

  return (
    <>
      <PageHeader
        back={
          <Link
            href={`/parent?child=${selected.studentId}`}
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Dashboard
          </Link>
        }
        title={item.title}
        description={`${item.courseOffering.subject.name} · Due ${formatDate(item.dueDate)}${item.maxScore != null ? ` · ${item.maxScore} points` : ""}`}
      />

      <div className="grid gap-6 md:grid-cols-3">
        <div className="flex flex-col gap-4 md:col-span-2">
          <Card>
            <CardHeader title="Homework" />
            <CardBody className="flex flex-col gap-3">
              {item.description && (
                <p className="text-sm whitespace-pre-line text-primary">
                  {item.description}
                </p>
              )}
              {item.materials.map((material) => (
                <a
                  key={material.id}
                  href={material.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-primary transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                >
                  <Paperclip className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                  {material.fileName}
                </a>
              ))}
              {!item.description && item.materials.length === 0 && (
                <p className="text-sm text-secondary">Nothing else attached to this homework.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Comments"
              description={`Between the tutor and ${selected.name}.`}
            />
            <CardBody>
              {item.comments.length === 0 ? (
                <p className="text-sm text-secondary">
                  No comments on this homework yet.
                </p>
              ) : (
                <div className="flex flex-col gap-4">
                  {item.comments.map((comment) => (
                    <div key={comment.id} className="text-sm">
                      <p className="font-medium text-primary">
                        {comment.authorName}
                        <span className="ml-2 inline-flex items-center gap-1 font-normal text-xs text-secondary">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden />
                          {relativeDateTimeLabel(comment.createdAt)}
                        </span>
                      </p>
                      {comment.body && (
                        <p className="mt-1.5 text-primary">{comment.body}</p>
                      )}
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
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-3">
          <Card>
            <CardHeader
              title={`${selected.name}'s Work`}
              action={
                <Badge tone={submitted ? "success" : "warning"}>
                  {submitted ? "Submitted" : "Not submitted"}
                </Badge>
              }
            />
            <CardBody className="flex flex-col gap-3">
              {submission?.submittedAt && (
                <p className="flex items-center gap-1 text-xs text-secondary">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Submitted {formatDateTime(submission.submittedAt)}
                </p>
              )}
              {attachments.length > 0 ? (
                <AttachmentTiles attachments={attachments} />
              ) : (
                <p className="text-sm text-secondary">No file attached.</p>
              )}
              {submission?.note && (
                <p className="text-sm text-primary">{submission.note}</p>
              )}
              {submission?.feedback && (
                <div className="rounded-lg border border-success/25 bg-success-surface p-3 text-sm">
                  <p className="font-medium text-success">Tutor feedback</p>
                  <p className="mt-1 text-primary">{submission.feedback}</p>
                </div>
              )}
              {!submission && (
                <p className="text-sm text-secondary">
                  {`${selected.name} hasn’t submitted anything for this yet.`}
                </p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
