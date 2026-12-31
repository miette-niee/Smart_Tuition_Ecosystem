import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Clock, RotateCcw, X } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getQuizForStudent, getStudentId } from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BackButton } from "@/components/ui/BackButton";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { dueDateLabel } from "@/lib/format";
import { startOfToday } from "@/services/queries/common";
import { cn } from "@/lib/cn";
import { isAutoGradable } from "@/services/quiz";
import { relativeDateTimeLabel } from "@/lib/format";
import { QuizTakeForm } from "./QuizTakeForm";
import { QuizCommentComposer } from "./QuizCommentComposer";

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export default async function QuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseOfferingId: string; quizId: string }>;
  searchParams: Promise<{ retake?: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const { courseOfferingId, quizId } = await params;
  const { retake } = await searchParams;

  const quiz = await getQuizForStudent(quizId, studentId);
  if (!quiz || quiz.courseOfferingId !== courseOfferingId) notFound();

  const submission = quiz.submission;
  const answers = (submission?.answers ?? {}) as Record<
    string,
    number | number[] | string
  >;
  const closed = quiz.closesAt ? new Date() > new Date(quiz.closesAt) : false;
  const retaking = retake === "1" && quiz.allowRetake && !closed;
  const showForm = (!submission || retaking) && !closed;

  return (
    <>
      <PageHeader
        back={
          <BackButton
            label={`Back to ${quiz.subjectName}`}
            fallbackHref={`/student/classes/${courseOfferingId}?tab=classwork`}
          />
        } title={quiz.title} description={quiz.instructions ?? undefined} />

      {showForm ? (
        <Card>
          <CardHeader
            title={retaking ? "Retake This Quiz" : "Answer Every Question"}
            description={`${quiz.questions.length} question${quiz.questions.length === 1 ? "" : "s"} · due ${dueDateLabel(quiz.dueDate, startOfToday())} · ${
              retaking
                ? "this replaces your previous submission"
                : quiz.allowRetake
                  ? "retakes allowed"
                  : "one attempt only"
            }`}
          />
          <CardBody>
            <QuizTakeForm quizId={quiz.id} questions={quiz.questions} />
          </CardBody>
        </Card>
      ) : !submission ? (
        <Card>
          <CardHeader
            title="Submissions Closed"
            description="This quiz is no longer accepting submissions."
          />
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="Submitted"
            description={
              quiz.showResultsToStudent
                ? `You scored ${submission.score}/${submission.maxScore}.${
                    quiz.ranking
                      ? ` Ranked ${ordinal(quiz.ranking.rank)} of ${quiz.ranking.total}.`
                      : ""
                  }`
                : "Your tutor hasn't released the results for this quiz yet."
            }
          />
          <CardBody className="flex flex-col gap-4">
            {quiz.showResultsToStudent &&
              quiz.questions.map((question, index) => {
                const given = answers[question.id];
                const gradable = isAutoGradable(question);

                return (
                  <div
                    key={question.id}
                    className={cn(
                      "flex flex-col gap-2",
                      index > 0 && "border-t border-border pt-4",
                    )}
                  >
                    <p className="text-sm font-medium text-primary">
                      {index + 1}. {question.prompt}
                    </p>

                    {(question.type === "SINGLE" || question.type === "MULTISELECT") && (
                      <div className="flex flex-col gap-1.5">
                        {(question.options ?? []).map((option, optionIndex) => {
                          const selectedIndices =
                            question.type === "MULTISELECT"
                              ? (Array.isArray(given) ? given : [])
                              : [given];
                          const correctIndices =
                            question.type === "MULTISELECT"
                              ? question.correctIndices ?? []
                              : [question.correctIndex];
                          const isSelected = selectedIndices.includes(optionIndex);
                          const isCorrect = correctIndices.includes(optionIndex);
                          return (
                            <div
                              key={optionIndex}
                              className={cn(
                                "flex items-center gap-2 rounded-md border px-3 py-2 text-sm",
                                isCorrect
                                  ? "border-success/40 bg-success-surface text-primary"
                                  : isSelected
                                    ? "border-error/40 bg-error-surface text-primary"
                                    : "border-border text-secondary",
                              )}
                            >
                              {isCorrect ? (
                                <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                              ) : isSelected ? (
                                <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
                              ) : (
                                <span className="h-4 w-4 shrink-0" aria-hidden />
                              )}
                              {option}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(question.type === "TEXT" ||
                      question.type === "TEXTAREA" ||
                      question.type === "NUMBER") && (
                      <div
                        className={cn(
                          "flex items-center gap-2 rounded-md border px-3 py-2 text-sm",
                          !gradable
                            ? "border-border text-secondary"
                            : question.type === "NUMBER"
                              ? given === question.correctValue
                                ? "border-success/40 bg-success-surface text-primary"
                                : "border-error/40 bg-error-surface text-primary"
                              : question.type === "TEXT" &&
                                  String(given ?? "").trim().toLowerCase() ===
                                    (question.correctAnswer ?? "").trim().toLowerCase()
                                ? "border-success/40 bg-success-surface text-primary"
                                : "border-error/40 bg-error-surface text-primary",
                        )}
                      >
                        {!gradable ? null : question.type === "NUMBER" ? (
                          given === question.correctValue ? (
                            <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                          ) : (
                            <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
                          )
                        ) : String(given ?? "").trim().toLowerCase() ===
                          (question.correctAnswer ?? "").trim().toLowerCase() ? (
                          <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                        ) : (
                          <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
                        )}
                        <span className="whitespace-pre-wrap">
                          {!gradable && "Your answer: "}
                          {String(given ?? "—")}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}

            {submission.feedback && (
              <p className="rounded-md bg-surface p-3 text-sm text-secondary">
                Tutor feedback: {submission.feedback}
              </p>
            )}

            {submission.gradedAt && (
              <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
                <p className="text-sm font-medium text-primary">Private Replies</p>
                {submission.comments.length === 0 ? (
                  <p className="text-sm text-secondary">
                    Ask your tutor a question about this grade.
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
            )}

            {quiz.allowRetake && !closed && (
              <Link
                href={`/student/classes/${courseOfferingId}/quiz/${quizId}?retake=1`}
                className="self-start"
              >
                <Button type="button" variant="secondary" icon={RotateCcw}>
                  Retake Quiz
                </Button>
              </Link>
            )}
          </CardBody>
        </Card>
      )}
    </>
  );
}
