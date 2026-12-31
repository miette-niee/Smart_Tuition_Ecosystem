import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Download,
  GraduationCap,
  Hourglass,
  Medal,
  Pencil,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MetaItem } from "@/components/ui/MetaItem";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { SubmissionStatusFilter } from "./SubmissionStatusFilter";
import { TextAnswerDetail } from "./TextAnswerDetail";
import type { getQuizAnalytics } from "@/services/queries/tutor";

function formatSeconds(seconds: number): string {
  return seconds < 60 ? `${seconds.toFixed(1)}s` : `${Math.round(seconds / 60)}m`;
}

function OptionResults({
  options,
  counts,
  correctIndices,
}: {
  options: string[];
  counts: number[];
  correctIndices: number[];
}) {
  return (
    <div className="flex flex-col gap-2">
      {options.map((option, index) => {
        const count = counts[index] ?? 0;
        const isCorrect = correctIndices.includes(index);
        const isWrongPick = !isCorrect && count > 0;
        return (
          <div
            key={index}
            className={cn(
              "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm",
              isCorrect
                ? "bg-success-surface text-primary"
                : isWrongPick
                  ? "bg-error-surface text-primary"
                  : "text-secondary",
            )}
          >
            {isCorrect ? (
              <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
            ) : isWrongPick ? (
              <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
            ) : (
              <span className="h-4 w-4 shrink-0" aria-hidden />
            )}
            <span className="flex-1">{option}</span>
            <span
              className={cn(
                "shrink-0 text-xs font-medium",
                isCorrect ? "text-success" : isWrongPick ? "text-error" : "text-secondary",
              )}
            >
              {count}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function scoreBandClass(score: number, maxScore: number): string {
  if (maxScore <= 0) return "bg-border";
  const pct = score / maxScore;
  if (pct >= 1) return "bg-success";
  if (pct >= 0.5) return "bg-warning";
  return "bg-error";
}

function LeaderboardBars({
  rows,
}: {
  rows: { studentId: string; name: string; score: number; maxScore: number }[];
}) {
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((row, index) => {
        const pct = row.maxScore > 0 ? (row.score / row.maxScore) * 100 : 0;
        const barClass = scoreBandClass(row.score, row.maxScore);
        return (
          <div key={row.studentId} className="flex items-center gap-3 text-sm">
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium",
                index < 3 ? "bg-surface text-primary" : "text-secondary",
              )}
            >
              {index < 3 ? <Medal className="h-3.5 w-3.5" aria-hidden /> : index + 1}
            </span>
            <span className="w-28 shrink-0 truncate text-secondary">{row.name}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
              <div className={cn("h-full rounded-full", barClass)} style={{ width: `${pct}%` }} />
            </div>
            <span className="w-12 shrink-0 text-right font-medium text-primary">
              {row.score}/{row.maxScore}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function TimeBars({
  rows,
}: {
  rows: { label: string; seconds: number }[];
}) {
  const max = Math.max(...rows.map((r) => r.seconds), 1);
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-3 text-sm">
          <span className="w-8 shrink-0 text-secondary">{row.label}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-secondary"
              style={{ width: `${(row.seconds / max) * 100}%` }}
            />
          </div>
          <span className="w-14 shrink-0 text-right font-medium text-primary">
            {formatSeconds(row.seconds)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function QuizAnalyticsContent({
  quiz,
  status,
  backHref,
  backLabel,
}: {
  quiz: NonNullable<Awaited<ReturnType<typeof getQuizAnalytics>>>;
  status?: string;
  backHref: string;
  backLabel: string;
}) {
  const roster = quiz.roster.filter((row) => {
    if (status === "submitted") return row.submitted;
    if (status === "not_submitted") return !row.submitted;
    return true;
  });

  const gradableAnswered = quiz.questionStats.filter((q) => q.gradable && q.answered > 0);
  const toughest =
    gradableAnswered.length > 0
      ? [...gradableAnswered].sort((a, b) => a.correct / a.answered - b.correct / b.answered)[0]
      : null;
  const toughestIndex = toughest
    ? quiz.questionStats.findIndex((q) => q.id === toughest.id)
    : -1;

  const timeRows = quiz.questionStats
    .map((q, index) => ({ label: `Q${index + 1}`, seconds: q.avgSeconds }))
    .filter((row): row is { label: string; seconds: number } => row.seconds !== null);

  return (
    <>
      <PageHeader
        back={
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {backLabel}
          </Link>
        }
        title={quiz.title}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {quiz.subjectName}
            <MetaItem icon={GraduationCap}>{quiz.gradeLevel}</MetaItem>
            <MetaItem icon={Calendar}>
              {quiz.dueDate ? `Due ${formatDate(quiz.dueDate)}` : "No due date"}
            </MetaItem>
            <span>{quiz.submittedCount} of {quiz.rosterCount} submitted</span>
          </span>
        }
        action={
          <div className="flex gap-2">
            <Link href={`/tutor/quizzes/${quiz.id}/edit`}>
              <Button icon={Pencil}>Edit</Button>
            </Link>
            <a
              href={`/tutor/quizzes/${quiz.id}/export?format=csv`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-bg px-3 text-sm font-medium text-primary hover:bg-surface"
            >
              <Download className="h-4 w-4" aria-hidden />
              CSV
            </a>
            <a
              href={`/tutor/quizzes/${quiz.id}/export?format=xlsx`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-bg px-3 text-sm font-medium text-primary hover:bg-surface"
            >
              <Download className="h-4 w-4" aria-hidden />
              XLSX
            </a>
          </div>
        }
      />

      <Card>
        <CardHeader
          title="Questions"
          description="Green is the correct option. Red is a wrong option someone actually picked."
        />
        <CardBody className="flex flex-col gap-5">
          {quiz.questionStats.map((question, index) => (
            <div
              key={question.id}
              className={cn(
                "flex flex-col gap-2",
                index > 0 && "border-t border-border pt-5",
              )}
            >
              <p className="text-sm font-medium text-primary">
                {index + 1}. {question.prompt}
              </p>

              {question.options.length > 0 ? (
                <OptionResults
                  options={question.options}
                  counts={question.optionCounts}
                  correctIndices={question.correctIndices}
                />
              ) : question.isFreeText ? (
                <TextAnswerDetail
                  correctAnswerLabel={question.correctAnswerLabel}
                  commonAnswer={question.commonAnswer}
                  responses={question.responses}
                />
              ) : null}

              {question.avgSeconds !== null && (
                <p className="flex items-center gap-1 text-xs text-secondary">
                  <Clock className="h-3.5 w-3.5" aria-hidden />
                  Avg. {formatSeconds(question.avgSeconds)} to answer
                </p>
              )}
            </div>
          ))}
        </CardBody>
      </Card>

      {(quiz.leaderboard.length > 0 ||
        quiz.mostRight ||
        quiz.mostWrong ||
        toughest ||
        quiz.fastestFinisher ||
        quiz.slowestFinisher ||
        timeRows.length > 0) && (
        <Card>
          <CardHeader title="Insights" />
          <CardBody className="flex flex-col gap-4">
            {(quiz.mostRight || quiz.mostWrong || toughest) && (
              <div className="grid gap-3 sm:grid-cols-3">
                {quiz.mostRight && (
                  <div className="flex items-center gap-3 rounded-lg border border-success/40 bg-success-surface p-3">
                    <Check className="h-5 w-5 shrink-0 text-success" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-primary">
                        {quiz.mostRight.name}
                      </p>
                      <p className="text-xs text-secondary">
                        Most correct — {quiz.mostRight.right} right
                      </p>
                    </div>
                  </div>
                )}
                {quiz.mostWrong && (
                  <div className="flex items-center gap-3 rounded-lg border border-error/40 bg-error-surface p-3">
                    <X className="h-5 w-5 shrink-0 text-error" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-primary">
                        {quiz.mostWrong.name}
                      </p>
                      <p className="text-xs text-secondary">
                        Most to review — {quiz.mostWrong.wrong} wrong
                      </p>
                    </div>
                  </div>
                )}
                {toughest && (
                  <div className="flex items-center gap-3 rounded-lg border border-warning/40 bg-warning-surface p-3">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-warning" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-primary">
                        Question {toughestIndex + 1}
                      </p>
                      <p className="text-xs text-secondary">
                        Toughest — {toughest.correct}/{toughest.answered} correct
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {(quiz.fastestFinisher || quiz.slowestFinisher) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {quiz.fastestFinisher && (
                  <div className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <Zap className="h-5 w-5 shrink-0 text-secondary" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-primary">
                        {quiz.fastestFinisher.name}
                      </p>
                      <p className="text-xs text-secondary">
                        Fastest — {formatSeconds(quiz.fastestFinisher.seconds)} total
                      </p>
                    </div>
                  </div>
                )}
                {quiz.slowestFinisher && (
                  <div className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <Hourglass className="h-5 w-5 shrink-0 text-secondary" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-primary">
                        {quiz.slowestFinisher.name}
                      </p>
                      <p className="text-xs text-secondary">
                        Slowest — {formatSeconds(quiz.slowestFinisher.seconds)} total
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {timeRows.length > 0 && (
              <div className="flex flex-col gap-2.5 rounded-lg border border-border p-3.5">
                <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                  <Clock className="h-4 w-4 text-secondary" aria-hidden />
                  Average Time per Question
                </p>
                <TimeBars rows={timeRows} />
              </div>
            )}

            {quiz.leaderboard.length > 0 && (
              <div className="flex flex-col gap-2.5 rounded-lg border border-border p-3.5">
                <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                  <Trophy className="h-4 w-4 text-warning" aria-hidden />
                  Score Leaderboard
                </p>
                <LeaderboardBars rows={quiz.leaderboard} />
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="Who Submitted" />
        <CardBody className="flex flex-col gap-4">
          <SubmissionStatusFilter status={status ?? ""} />
          <ul className="flex flex-col gap-2">
            {roster.map((student) => (
              <li
                key={student.studentId}
                className={cn(
                  "relative flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3",
                  student.submitted && "transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                )}
              >
                {student.submitted && (
                  <Link
                    href={`/tutor/quizzes/${quiz.id}/${student.studentId}`}
                    className="absolute inset-0 rounded-lg"
                    aria-label={`View ${student.name}'s submission`}
                  />
                )}
                <div className="relative min-w-0">
                  <Link
                    href={`/tutor/students/${student.studentId}?attSubject=${encodeURIComponent(quiz.subjectName)}&testSubject=${encodeURIComponent(quiz.subjectName)}&hwSubject=${encodeURIComponent(quiz.subjectName)}`}
                    className="relative z-10 text-sm font-medium text-primary hover:underline"
                  >
                    {student.name}
                  </Link>
                  {student.submittedAt && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-secondary">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      Submitted {formatDateTime(student.submittedAt)}
                    </p>
                  )}
                </div>
                {student.submitted ? (
                  <Badge tone="success">
                    <Check className="mr-1 inline h-3 w-3" aria-hidden />
                    {student.score}/{student.maxScore}
                  </Badge>
                ) : (
                  <Badge tone="warning">
                    <X className="mr-1 inline h-3 w-3" aria-hidden />
                    Not submitted
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </>
  );
}
