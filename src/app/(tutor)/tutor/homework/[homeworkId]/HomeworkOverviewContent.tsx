import Link from "next/link";
import { ArrowLeft, Calendar, Check, Clock, GraduationCap, Paperclip, Pencil, X } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MetaItem } from "@/components/ui/MetaItem";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { SubmissionStatusFilter } from "../../quizzes/[quizId]/SubmissionStatusFilter";
import type { getHomeworkOverviewForTutor } from "@/services/queries/tutor";

export function HomeworkOverviewContent({
  homework,
  status,
  backHref,
  backLabel,
}: {
  homework: NonNullable<Awaited<ReturnType<typeof getHomeworkOverviewForTutor>>>;
  status?: string;
  backHref: string;
  backLabel: string;
}) {
  const submittedCount = homework.roster.filter((row) => row.submitted).length;
  const roster = homework.roster.filter((row) => {
    if (status === "submitted") return row.submitted;
    if (status === "not_submitted") return !row.submitted;
    return true;
  });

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
        title={homework.title}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {homework.subjectName}
            <MetaItem icon={GraduationCap}>{homework.gradeLevel}</MetaItem>
            <MetaItem icon={Calendar}>Due {formatDate(homework.dueDate)}</MetaItem>
            <span>{submittedCount} of {homework.roster.length} submitted</span>
          </span>
        }
        action={
          <Link href={`/tutor/homework/${homework.id}/edit`}>
            <Button icon={Pencil}>Edit</Button>
          </Link>
        }
      />

      <Card>
        <CardHeader title="Brief" />
        <CardBody className="flex flex-col gap-3">
          {homework.description && (
            <p className="text-sm whitespace-pre-line text-primary">{homework.description}</p>
          )}
          {homework.materials.map((material) => (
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
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Who Submitted" />
        <CardBody className="flex flex-col gap-4">
          <SubmissionStatusFilter status={status ?? ""} />
          <ul className="flex flex-col gap-2">
            {roster.map((row) => (
              <li
                key={row.studentId}
                className={cn(
                  "relative flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3",
                  row.submitted && "transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                )}
              >
                {row.submitted && (
                  <Link
                    href={`/tutor/homework/${homework.id}/${row.studentId}`}
                    className="absolute inset-0 rounded-lg"
                    aria-label={`View ${row.name}'s submission`}
                  />
                )}
                <div className="relative min-w-0">
                  <Link
                    href={`/tutor/students/${row.studentId}?attSubject=${encodeURIComponent(homework.subjectName)}&testSubject=${encodeURIComponent(homework.subjectName)}&hwSubject=${encodeURIComponent(homework.subjectName)}`}
                    className="relative z-10 text-sm font-medium text-primary hover:underline"
                  >
                    {row.name}
                  </Link>
                  {row.submittedAt && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-secondary">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      Submitted {formatDateTime(row.submittedAt)}
                    </p>
                  )}
                </div>
                {row.submitted ? (
                  <Badge tone={row.graded ? "success" : "warning"}>
                    <Check className="mr-1 inline h-3 w-3" aria-hidden />
                    {row.graded
                      ? `${row.score}${homework.maxScore != null ? `/${homework.maxScore}` : ""}`
                      : "Awaiting grading"}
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
