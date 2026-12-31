"use client";

import Link from "next/link";
import { ChevronRight, ClipboardList, ListChecks, Radio } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { classworkDueLabel, classworkDueTone, isLateSubmission } from "@/lib/format";
import { startOfToday } from "@/lib/dateTime";
import { cn } from "@/lib/cn";
import type { getClassworkForStudent } from "@/services/queries/student";

type ClassworkData = Awaited<ReturnType<typeof getClassworkForStudent>>;

const DUE_TONE_CLASS: Record<"error" | "warning" | "neutral", string> = {
  error: "font-medium text-error",
  warning: "font-medium text-warning",
  neutral: "text-secondary",
};

export function Classwork({
  data,
  courseOfferingId,
}: {
  data: ClassworkData;
  courseOfferingId: string;
}) {
  const today = startOfToday();

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader
          title="Homework"
          description="Open one to see the brief, attach your work, and ask a question."
        />
        <CardBody>
          {data.homework.length === 0 ? (
            <EmptyState
              title="No Homework Set"
              description="Anything your tutor assigns for this class appears here."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {data.homework.map((item) => (
                <HomeworkSummary
                  key={item.id}
                  item={item}
                  today={today}
                  courseOfferingId={courseOfferingId}
                />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Quizzes"
          description="Answers are saved immediately; your tutor confirms the final score."
        />
        <CardBody>
          {data.quizzes.length === 0 ? (
            <EmptyState
              title="No Quizzes Set"
              description="Quizzes your tutor creates for this class appear here."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {data.quizzes.map((quiz) => {
                const submission = quiz.submissions[0];
                const label = classworkDueLabel(quiz.dueDate, today);
                const overdue = !submission && quiz.dueDate !== null && quiz.dueDate < today;
                const late =
                  submission != null &&
                  quiz.dueDate !== null &&
                  isLateSubmission(submission.submittedAt, quiz.dueDate);
                const dueTone = submission ? "neutral" : classworkDueTone(quiz.dueDate, today);
                const questionCount = quiz.questionCount;
                const pointsSuffix = questionCount > 0 ? `${questionCount} point${questionCount === 1 ? "" : "s"}` : null;
                return (
                  <li key={quiz.id}>
                    <Link
                      href={`/student/classes/${courseOfferingId}/quiz/${quiz.id}`}
                      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-surface text-warning">
                          <ListChecks className="h-5 w-5" aria-hidden />
                        </span>
                        <div className="min-w-0">
                          <p className="text-base font-medium text-primary">{quiz.title}</p>
                          {(!submission || pointsSuffix) && (
                            <p className={cn("mt-0.5 text-sm", submission ? "text-secondary" : DUE_TONE_CLASS[dueTone])}>
                              {submission
                                ? pointsSuffix
                                : `Due ${label}${pointsSuffix ? ` · ${pointsSuffix}` : ""}`}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {submission ? (
                          <Badge tone={submission.gradedAt ? "success" : late ? "warning" : "success"}>
                            {submission.gradedAt
                              ? `${submission.score}/${submission.maxScore}`
                              : late
                                ? "Late"
                                : "Submitted"}
                          </Badge>
                        ) : (
                          <Badge tone={overdue ? "error" : "warning"}>
                            {overdue ? "Missing" : "Assigned"}
                          </Badge>
                        )}
                        <ChevronRight className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Live Quizzes"
          description="Join whenever your tutor is hosting one — everyone answers together, racing the clock."
        />
        <CardBody>
          {data.liveQuizzes.length === 0 ? (
            <EmptyState
              title="Nothing Live Right Now"
              description="A live quiz appears here the moment your tutor starts hosting one."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {data.liveQuizzes.map((session) => (
                <li key={session.sessionId}>
                  <Link
                    href={`/student/classes/${courseOfferingId}/live-quiz/${session.sessionId}`}
                    className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-surface text-warning">
                        <Radio className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-medium text-primary">{session.title}</p>
                        <p className="mt-0.5 text-sm text-secondary">
                          {session.status === "LOBBY" ? "Waiting to start" : "In progress"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone="success">{session.joined ? "Rejoin" : "Join"}</Badge>
                      <ChevronRight className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function HomeworkSummary({
  item,
  today,
  courseOfferingId,
}: {
  item: ClassworkData["homework"][number];
  today: Date;
  courseOfferingId: string;
}) {
  const submission = item.submissions[0];
  const submitted = submission?.status === "SUBMITTED";
  const overdue = !submitted && item.dueDate < today;
  const graded = submission?.gradedAt != null;
  const late =
    submitted && submission!.submittedAt != null && isLateSubmission(submission!.submittedAt, item.dueDate);
  const dueLabel = classworkDueLabel(item.dueDate, today);
  const dueTone = submitted ? "neutral" : classworkDueTone(item.dueDate, today);
  const pointsSuffix = item.maxScore != null ? `${item.maxScore} points` : null;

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

  return (
    <li>
      <Link
        href={`/student/classes/${courseOfferingId}/classwork/${item.id}`}
        className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-surface text-warning">
            <ClipboardList className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-base font-medium text-primary">{item.title}</p>
            {(!submitted || pointsSuffix) && (
              <p className={cn("mt-0.5 text-sm", submitted ? "text-secondary" : DUE_TONE_CLASS[dueTone])}>
                {submitted ? pointsSuffix : `Due ${dueLabel}${pointsSuffix ? ` · ${pointsSuffix}` : ""}`}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={workStatus.tone}>{workStatus.label}</Badge>
          <ChevronRight className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
        </div>
      </Link>
    </li>
  );
}
