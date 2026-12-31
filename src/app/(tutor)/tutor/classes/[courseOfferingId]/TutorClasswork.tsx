"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Calendar, Clock, ListChecks, Plus, Radio } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { restoreHomework, restoreQuiz } from "@/services/actions/coursework";
import {
  classworkDueLabel,
  classworkDueTone,
  formatDate,
  formatDateTime,
  isClassworkArchived,
} from "@/lib/format";
import type { getClassworkOverviewForTutor } from "@/services/queries/tutor";

function submissionTone(submitted: number, total: number): BadgeTone {
  if (total === 0) return "neutral";
  const doubled = submitted * 2;
  if (doubled < total) return "error";
  if (doubled === total) return "warning";
  return "success";
}

const DUE_TONE_CLASS: Record<"error" | "warning" | "neutral", string> = {
  error: "text-error",
  warning: "text-warning",
  neutral: "text-secondary",
};

function ScheduleMeta({ postAt, closesAt }: { postAt: Date | null; closesAt: Date | null }) {
  const scheduled = postAt && postAt > new Date();
  if (!scheduled && !closesAt) return null;
  return (
    <>
      {scheduled && (
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3 shrink-0" aria-hidden />
          Post: {formatDateTime(postAt)}
        </span>
      )}
      {closesAt && (
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3 shrink-0" aria-hidden />
          Archive: {formatDateTime(closesAt)}
        </span>
      )}
    </>
  );
}

const DUE_QUALIFIERS = new Set(["Today", "Yesterday", "Tomorrow", "Soon"]);

function DueDateText({ dueDate }: { dueDate: Date | null }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Calendar className="h-3 w-3 shrink-0" aria-hidden />
      {dueDate ? `Due ${formatDate(dueDate)}` : "No due date"}
    </span>
  );
}

function DueQualifierBadge({ dueDate }: { dueDate: Date | null }) {
  const today = new Date();
  const qualifier = classworkDueLabel(dueDate, today);
  if (!DUE_QUALIFIERS.has(qualifier)) return null;
  return <Badge tone={classworkDueTone(dueDate, today)}>{qualifier}</Badge>;
}

type ArchiveFilter = "active" | "archived";

export function TutorClasswork({
  courseOfferingId,
  data,
}: {
  courseOfferingId: string;
  data: Awaited<ReturnType<typeof getClassworkOverviewForTutor>>;
}) {
  const { homework, quizzes, liveQuizzes, totalStudents } = data;
  const [homeworkFilter, setHomeworkFilter] = useState<ArchiveFilter>("active");
  const [quizFilter, setQuizFilter] = useState<ArchiveFilter>("active");

  function matchesFilter(
    item: { dueDate: Date | null; closesAt: Date | null },
    filter: ArchiveFilter,
  ): boolean {
    return filter === "archived"
      ? isClassworkArchived(item.dueDate, item.closesAt)
      : !isClassworkArchived(item.dueDate, item.closesAt);
  }

  const [visibleHomework, setVisibleHomework] = useState(() =>
    homework.filter((item) => matchesFilter(item, homeworkFilter)),
  );
  const [visibleQuizzes, setVisibleQuizzes] = useState(() =>
    quizzes.filter((item) => matchesFilter(item, quizFilter)),
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisibleHomework(homework.filter((item) => matchesFilter(item, homeworkFilter)));
  }, [homework, homeworkFilter]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisibleQuizzes(quizzes.filter((item) => matchesFilter(item, quizFilter)));
  }, [quizzes, quizFilter]);

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader
          title="Homework"
          action={
            <Link href={`/tutor/homework/new?courseOfferingId=${courseOfferingId}`}>
              <Button icon={Plus} size="sm">New Homework</Button>
            </Link>
          }
        />
        <CardBody className="flex flex-col gap-3">
          {homework.length > 0 && (
            <Select
              label="Show"
              value={homeworkFilter}
              onChange={(event) => setHomeworkFilter(event.target.value as ArchiveFilter)}
              options={[
                { value: "active", label: "Active" },
                { value: "archived", label: "Archived" },
              ]}
              className="w-36"
            />
          )}
          {visibleHomework.length === 0 ? (
            <EmptyState
              title={homeworkFilter === "archived" ? "Nothing Archived" : "Nothing Assigned Yet"}
              description={
                homeworkFilter === "archived"
                  ? "Homework past its due date or close time lands here."
                  : "Homework you set for this class appears here."
              }
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {visibleHomework.map((item) => (
                <li
                  key={item.id}
                  className="relative flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                >
                  <Link
                    href={`/tutor/classes/${courseOfferingId}?tab=classwork&homeworkId=${item.id}`}
                    className="absolute inset-0 rounded-lg"
                    aria-label={`Open ${item.title}`}
                  />
                  <div className="relative flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-surface text-warning">
                      <BookOpen className="h-5 w-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-primary">{item.title}</p>
                        <DueQualifierBadge dueDate={item.dueDate} />
                      </div>
                      <p className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs ${DUE_TONE_CLASS[classworkDueTone(item.dueDate, new Date())]}`}>
                        <DueDateText dueDate={item.dueDate} />
                        <span className="text-secondary">
                          <ScheduleMeta postAt={item.postAt} closesAt={item.closesAt} />
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="relative z-10 flex items-center gap-2">
                    {homeworkFilter === "archived" && <Badge tone="neutral">Archived</Badge>}
                    <Badge tone={submissionTone(item._count.submissions, totalStudents)}>
                      {item._count.submissions}/{totalStudents} submitted
                    </Badge>
                    {homeworkFilter === "archived" && (
                      <ActionButton
                        action={restoreHomework}
                        fields={{ id: item.id }}
                        label="Restore"
                        variant="secondary"
                        size="sm"
                        confirm={`Restore "${item.title}"? Students will be able to see it again.`}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Quizzes"
          action={
            <Link href={`/tutor/quizzes/new?courseOfferingId=${courseOfferingId}`}>
              <Button icon={Plus} size="sm">New Quiz</Button>
            </Link>
          }
        />
        <CardBody className="flex flex-col gap-3">
          {quizzes.length > 0 && (
            <Select
              label="Show"
              value={quizFilter}
              onChange={(event) => setQuizFilter(event.target.value as ArchiveFilter)}
              options={[
                { value: "active", label: "Active" },
                { value: "archived", label: "Archived" },
              ]}
              className="w-36"
            />
          )}
          {visibleQuizzes.length === 0 ? (
            <EmptyState
              title={quizFilter === "archived" ? "Nothing Archived" : "Nothing Assigned Yet"}
              description={
                quizFilter === "archived"
                  ? "Quizzes past their due date or close time land here."
                  : "Quizzes you set for this class appear here."
              }
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {visibleQuizzes.map((item) => (
                <li
                  key={item.id}
                  className="relative flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                >
                  <Link
                    href={`/tutor/classes/${courseOfferingId}?tab=classwork&quizId=${item.id}`}
                    className="absolute inset-0 rounded-lg"
                    aria-label={`Open ${item.title}`}
                  />
                  <div className="relative flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-surface text-warning">
                      <ListChecks className="h-5 w-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-primary">{item.title}</p>
                        <DueQualifierBadge dueDate={item.dueDate} />
                      </div>
                      <p
                        className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs ${item.dueDate ? DUE_TONE_CLASS[classworkDueTone(item.dueDate, new Date())] : "text-secondary"}`}
                      >
                        <DueDateText dueDate={item.dueDate} />
                        <span className="text-secondary">
                          <ScheduleMeta postAt={item.postAt} closesAt={item.closesAt} />
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="relative z-10 flex items-center gap-2">
                    {quizFilter === "archived" && <Badge tone="neutral">Archived</Badge>}
                    <Badge tone={submissionTone(item._count.submissions, totalStudents)}>
                      {item._count.submissions}/{totalStudents} submitted
                    </Badge>
                    {quizFilter === "archived" && (
                      <ActionButton
                        action={restoreQuiz}
                        fields={{ id: item.id }}
                        label="Restore"
                        variant="secondary"
                        size="sm"
                        confirm={`Restore "${item.title}"? Students will be able to see it again.`}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Live Quizzes"
          description="Host a Kahoot-style round — everyone answers the same question at once, racing the clock."
          action={
            <Link href={`/tutor/live-quizzes/new?courseOfferingId=${courseOfferingId}`}>
              <Button icon={Plus} size="sm">New Live Quiz</Button>
            </Link>
          }
        />
        <CardBody className="flex flex-col gap-3">
          {liveQuizzes.length === 0 ? (
            <EmptyState
              title="No Live Quizzes Yet"
              description="Build a deck of questions, then host it live whenever you're ready."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {liveQuizzes.map((deck) => (
                <li key={deck.id} className="relative">
                  <Link
                    href={`/tutor/live-quizzes/${deck.id}/host`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-surface text-warning">
                        <Radio className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-primary">{deck.title}</p>
                        <p className="text-xs text-secondary">
                          {deck.questionCount} question{deck.questionCount === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                    <Badge tone={deck.activeSession ? "success" : "neutral"}>
                      {deck.activeSession
                        ? deck.activeSession.status === "LOBBY"
                          ? "Lobby open"
                          : "Live now"
                        : "Host"}
                    </Badge>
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
