import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getQuizSubmissionDetailForTutor, getTutorId } from "@/services/queries/tutor";
import { BackButton } from "@/components/ui/BackButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { QuizAnswerReview } from "@/components/feature/QuizAnswerReview";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { formatDateTime, relativeDateTimeLabel } from "@/lib/format";
import { QuizCommentComposer } from "@/app/(student)/student/classes/[courseOfferingId]/quiz/[quizId]/QuizCommentComposer";
import { GradeQuizForm } from "./GradeQuizForm";

export default async function TutorQuizSubmissionPage({
  params,
}: {
  params: Promise<{ quizId: string; studentId: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { quizId, studentId } = await params;

  const quiz = await getQuizSubmissionDetailForTutor(tutorId, quizId, studentId);
  if (!quiz) notFound();

  const submission = quiz.submission;
  const answers = submission.answers as Record<string, number | number[] | string>;

  return (
    <>
      <PageHeader
        back={
          <BackButton label={`Back to ${quiz.title}`} fallbackHref={`/tutor/quizzes/${quizId}`} />
        }
        title={quiz.title}
        description={`${submission.student.user.name} · ${quiz.subjectName} · submitted ${formatDateTime(submission.submittedAt)}`}
      />

      <div className="grid gap-6 md:grid-cols-3">
        <div className="flex flex-col gap-4 md:col-span-2">
          <Card>
            <CardHeader title="Answers" />
            <CardBody>
              <QuizAnswerReview questions={quiz.questions} answers={answers} />
            </CardBody>
          </Card>

          <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
            <p className="text-sm font-medium text-primary">Private Replies</p>
            {submission.comments.length === 0 ? (
              <p className="text-sm text-secondary">
                Nothing from {submission.student.user.name} yet.
              </p>
            ) : (
              submission.comments.map((comment) => (
                <div key={comment.id} className="text-sm">
                  <p className="font-medium text-primary">
                    {comment.author.name}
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
            <QuizCommentComposer submissionId={submission.id} />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Card>
            <CardHeader title="Grade" />
            <CardBody>
              <GradeQuizForm
                submissionId={submission.id}
                maxScore={submission.maxScore}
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
