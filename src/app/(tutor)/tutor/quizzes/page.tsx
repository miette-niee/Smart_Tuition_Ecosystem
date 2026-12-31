import Link from "next/link";
import { Calendar, GraduationCap, Plus } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorOfferings, getTutorQuizzes } from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { deleteQuiz, restoreQuiz } from "@/services/actions/coursework";
import { formatDate, dueDateTone, isClassworkArchived, submissionTone } from "@/lib/format";
import { startOfToday } from "@/services/queries/common";
import { AssignedWorkFilters } from "../homework/AssignedWorkFilters";
import { ClassesStatusFilter } from "@/components/feature/ClassesStatusFilter";
import { cn } from "@/lib/cn";

const DUE_TONE_CLASS = {
  error: "text-error",
  warning: "text-warning",
  neutral: "text-secondary",
} as const;

export default async function TutorQuizzesPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; standard?: string; status?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);

  const [allQuizzes, offerings] = await Promise.all([
    getTutorQuizzes(tutorId),
    getTutorOfferings(tutorId),
  ]);
  const { subject, standard, status: rawStatus } = await searchParams;
  const status: "active" | "archived" = rawStatus === "archived" ? "archived" : "active";
  const today = startOfToday();

  const enrolledByOffering = new Map(
    offerings.map((offering) => [offering.id, offering._count.enrolments]),
  );

  const subjectOptions = [
    ...new Map(offerings.map((o) => [o.subject.name, { value: o.subject.name, label: o.subject.name }])).values(),
  ];
  const standardOptions = [
    ...new Map(
      offerings.map((o) => [
        o.subject.gradeLevel.id,
        { value: o.subject.gradeLevel.id, label: o.subject.gradeLevel.label, sortOrder: o.subject.gradeLevel.sortOrder },
      ]),
    ).values(),
  ]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ value, label }) => ({ value, label }));

  const quizzes = allQuizzes.filter((quiz) => {
    if (subject && quiz.courseOffering.subject.name !== subject) return false;
    if (standard && quiz.courseOffering.subject.gradeLevelId !== standard) return false;
    const archived = isClassworkArchived(quiz.dueDate, quiz.closesAt);
    return status === "archived" ? archived : !archived;
  });

  return (
    <>
      <PageHeader
        title="Quizzes"
        description="Multiple-choice quizzes for your classes."
        action={
          <Link href="/tutor/quizzes/new">
            <Button icon={Plus} disabled={offerings.length === 0}>
              New Quiz
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap gap-3">
        <ClassesStatusFilter status={status} />
        {(subjectOptions.length > 1 || standardOptions.length > 1) && (
          <AssignedWorkFilters
            subject={subject ?? ""}
            standard={standard ?? ""}
            subjectOptions={subjectOptions}
            standardOptions={standardOptions}
          />
        )}
      </div>

      <Card>
        <CardHeader title="Your Quizzes" />
        <CardBody>
          {quizzes.length === 0 ? (
            <EmptyState
              title={status === "archived" ? "Nothing Archived" : "No Quizzes Yet"}
              description={
                status === "archived"
                  ? "Quizzes past their due date or close time land here."
                  : "Create one and enrolled students can attempt it right away."
              }
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {quizzes.map((quiz) => {
                const questionCount = Array.isArray(quiz.questions)
                  ? quiz.questions.length
                  : 0;
                const tone = dueDateTone(quiz.dueDate, today);
                const total = enrolledByOffering.get(quiz.courseOfferingId) ?? 0;
                const submitted = quiz._count.submissions;
                return (
                  <li
                    key={quiz.id}
                    className="relative flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <Link
                      href={`/tutor/quizzes/${quiz.id}`}
                      className="absolute inset-0 rounded-lg"
                      aria-label={`Open ${quiz.title}`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary">
                        {quiz.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-sm text-secondary">
                        {quiz.courseOffering.subject.name} ·{" "}
                        <span className="inline-flex items-center gap-1.5 align-middle">
                          <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                          {quiz.courseOffering.subject.gradeLevel.label}
                        </span>{" "}
                        ·{" "}
                        <span className={cn("inline-flex items-center gap-1", DUE_TONE_CLASS[tone])}>
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {quiz.dueDate ? `Due ${formatDate(quiz.dueDate)}` : "No due date"}
                        </span>{" "}
                        · {questionCount} question
                        {questionCount === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="relative z-10 flex items-center gap-2">
                      {status === "archived" && (
                        <>
                          <Badge tone="neutral">Archived</Badge>
                          <ActionButton
                            action={restoreQuiz}
                            fields={{ id: quiz.id }}
                            label="Restore"
                            variant="secondary"
                            size="sm"
                          />
                        </>
                      )}
                      <Badge tone={submissionTone(submitted, total)}>
                        {submitted}/{total} submitted
                      </Badge>
                      <ActionButton
                        action={deleteQuiz}
                        fields={{ id: quiz.id }}
                        label="Delete"
                        icon="delete"
                        variant="danger"
                        confirm={`Delete "${quiz.title}"? Submissions are deleted too.`}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  );
}
