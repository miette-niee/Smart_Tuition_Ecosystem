"use client";

import { Calendar, Clock, Paperclip } from "lucide-react";
import { ActionButton } from "@/components/feature/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { unsubmitHomework } from "@/services/actions/coursework";
import {
  classworkDueLabel,
  classworkDueTone,
  formatDate,
  formatDateTime,
  isLateSubmission,
  relativeDateTimeLabel,
} from "@/lib/format";
import type { HomeworkDetail } from "@/services/queries/student";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { HomeworkCommentComposer } from "./HomeworkCommentComposer";
import { HomeworkFileUpload } from "./HomeworkFileUpload";
import { SubmitHomeworkForm } from "./SubmitHomeworkForm";

const DUE_QUALIFIERS = new Set(["Today", "Yesterday", "Tomorrow", "Soon"]);

export function HomeworkDetailView({
  item,
  today,
}: {
  item: HomeworkDetail;
  today: Date;
}) {
  const submission = item.submissions[0];
  const submitted = submission?.status === "SUBMITTED";
  const attachments = submission?.attachments ?? [];
  const hasFile = attachments.length > 0;
  const overdue = !submitted && item.dueDate < today;
  const graded = submission?.gradedAt != null;
  const closed = item.closesAt ? new Date() > new Date(item.closesAt) : false;
  const late =
    submitted && submission!.submittedAt != null && isLateSubmission(submission!.submittedAt, item.dueDate);

  const workStatus = graded
    ? {
        label:
          item.maxScore != null ? `${submission!.score}/${item.maxScore}` : `Score: ${submission!.score}`,
        tone: "success" as const,
      }
    : submitted
      ? late
        ? { label: "Late", tone: "warning" as const }
        : { label: "Submitted", tone: "success" as const }
      : overdue
        ? { label: "Missing", tone: "error" as const }
        : { label: "Assigned", tone: "warning" as const };

  const dueLabel = classworkDueLabel(item.dueDate, today);
  const dueQualifierTone = classworkDueTone(item.dueDate, today);

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <div className="flex flex-col gap-4 md:col-span-2">
        <div className="rounded-lg border border-border p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1 text-sm text-secondary">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Due {formatDate(item.dueDate)}
              {item.maxScore != null && ` · ${item.maxScore} points`}
            </p>
            {!submitted && DUE_QUALIFIERS.has(dueLabel) && (
              <Badge tone={dueQualifierTone}>{dueLabel}</Badge>
            )}
          </div>

          {item.description && (
            <p className="mt-3 text-sm whitespace-pre-line text-primary">
              {item.description}
            </p>
          )}

          {item.materials.map((material) => (
            <a
              key={material.id}
              href={material.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-primary transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
            >
              <Paperclip className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
              {material.fileName}
            </a>
          ))}
        </div>

        {submission?.feedback && (
          <div className="rounded-lg border border-success/25 bg-success-surface p-3 text-sm">
            <p className="font-medium text-success">Tutor feedback</p>
            <p className="mt-1 text-primary">{submission.feedback}</p>
          </div>
        )}

        <div className="flex flex-col gap-4 rounded-lg border border-border p-5">
          <p className="text-base font-semibold text-primary">Private Comments</p>
          {item.comments.length === 0 ? (
            <p className="text-sm text-secondary">
              Ask your tutor a question about this homework.
            </p>
          ) : (
            item.comments.map((comment) => (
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
            ))
          )}
          <HomeworkCommentComposer homeworkId={item.id} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="rounded-lg border border-border">
          <div className="flex items-center justify-between gap-3 rounded-t-lg border-b border-border bg-header px-4 py-3.5">
            <p className="text-base font-semibold text-primary">Your Work</p>
            <Badge tone={workStatus.tone}>{workStatus.label}</Badge>
          </div>

          <div className="flex flex-col gap-4 p-4">
            {submission?.submittedAt && (
              <p className="flex items-center gap-1 text-xs text-secondary">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Submitted {formatDateTime(submission.submittedAt)}
              </p>
            )}

            {submitted ? (
              <>
                {hasFile ? (
                  <AttachmentTiles attachments={attachments} />
                ) : (
                  <p className="text-sm text-secondary">No file attached.</p>
                )}
                {item.allowResubmit && !closed ? (
                  <div className="flex justify-end">
                    <ActionButton
                      action={unsubmitHomework}
                      fields={{ homeworkId: item.id }}
                      label="Unsubmit"
                      icon="undo"
                      variant="secondary"
                      size="md"
                      confirm="Unsubmit this homework? Your tutor is told when you unsubmit."
                    />
                  </div>
                ) : (
                  <p className="text-xs text-secondary">
                    Locked by your tutor — this can no longer be changed.
                  </p>
                )}
              </>
            ) : closed ? (
              <p className="text-sm text-secondary">
                This homework is no longer accepting submissions.
              </p>
            ) : (
              <>
                <HomeworkFileUpload
                  homeworkId={item.id}
                  attachments={attachments}
                />

                <SubmitHomeworkForm
                  homeworkId={item.id}
                  hasFile={hasFile}
                  initialNote={submission?.note ?? ""}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
