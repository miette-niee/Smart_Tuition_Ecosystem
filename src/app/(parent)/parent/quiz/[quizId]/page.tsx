import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getQuizDetailForParent, resolveSelectedChild } from "@/services/queries/parent";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { QuizAnswerReview } from "@/components/feature/QuizAnswerReview";
import type { QuizQuestion } from "@/services/quiz";
import { formatDateTime } from "@/lib/format";

export default async function ParentQuizDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ quizId: string }>;
  searchParams: Promise<{ child?: string }>;
}) {
  const user = await requireRole(Role.PARENT);
  const { quizId } = await params;
  const { child } = await searchParams;
  const { selected } = await resolveSelectedChild(user.id, child);
  if (!selected) notFound();

  const quiz = await getQuizDetailForParent(selected.studentId, quizId);
  if (!quiz) notFound();

  const submission = quiz.submission;
  const answers = submission.answers as Record<string, number | number[] | string>;

  return (
    <>
      <PageHeader
        back={
          <Link
            href={`/parent/progress?child=${selected.studentId}`}
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Progress
          </Link>
        }
        title={quiz.title}
        description={`${selected.name} · ${quiz.subjectName} · submitted ${formatDateTime(submission.submittedAt!)}`}
      />

      <Card>
        <CardHeader
          title="Answers"
          description={
            quiz.showResultsToStudent
              ? submission.gradedAt
                ? `Scored ${submission.score}/${submission.maxScore}.`
                : "Submitted, awaiting confirmation."
              : "The tutor hasn't released results for this quiz yet."
          }
        />
        <CardBody>
          {quiz.showResultsToStudent ? (
            <QuizAnswerReview questions={quiz.questions as unknown as QuizQuestion[]} answers={answers} />
          ) : (
            <p className="text-sm text-secondary">
              Check back once results are released to see the questions and {selected.name}&rsquo;s answers.
            </p>
          )}
        </CardBody>
      </Card>

      {submission.feedback && (
        <div className="rounded-lg border border-success/25 bg-success-surface p-3 text-sm">
          <p className="font-medium text-success">Tutor feedback</p>
          <p className="mt-1 text-primary">{submission.feedback}</p>
        </div>
      )}
    </>
  );
}
