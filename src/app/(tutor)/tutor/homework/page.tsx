import Link from "next/link";
import { Calendar, GraduationCap, Plus } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorHomework, getTutorId, getTutorOfferings } from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { AssignedWorkFilters } from "./AssignedWorkFilters";
import { ClassesStatusFilter } from "@/components/feature/ClassesStatusFilter";
import { deleteHomework, restoreHomework } from "@/services/actions/coursework";
import { formatDate, dueDateTone, isClassworkArchived, submissionTone } from "@/lib/format";
import { startOfToday } from "@/services/queries/common";
import { cn } from "@/lib/cn";

const DUE_TONE_CLASS = {
  error: "text-error",
  warning: "text-warning",
  neutral: "text-secondary",
} as const;

export default async function TutorHomeworkPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; standard?: string; status?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);

  const [allHomework, offerings] = await Promise.all([
    getTutorHomework(tutorId),
    getTutorOfferings(tutorId),
  ]);
  const { subject, standard, status: rawStatus } = await searchParams;
  const status: "active" | "archived" = rawStatus === "archived" ? "archived" : "active";
  const today = startOfToday();

  const classOptions = offerings.map((offering) => ({
    value: offering.id,
    label: `${offering.subject.name} · ${offering.subject.gradeLevel.label}`,
  }));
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

  const homework = allHomework.filter((item) => {
    if (subject && item.courseOffering.subject.name !== subject) return false;
    if (standard && item.courseOffering.subject.gradeLevelId !== standard) return false;
    const archived = isClassworkArchived(item.dueDate, item.closesAt);
    return status === "archived" ? archived : !archived;
  });

  return (
    <>
      <PageHeader
        title="Homework"
        description="What you've set, and how many have submitted."
        action={
          <Link href="/tutor/homework/new">
            <Button icon={Plus} disabled={classOptions.length === 0}>
              New Homework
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
        <CardHeader title="Assigned Homework" />
        <CardBody>
          {homework.length === 0 ? (
            <EmptyState
              title={status === "archived" ? "Nothing Archived" : "Nothing Assigned Yet"}
              description={
                status === "archived"
                  ? "Homework past its due date or close time lands here."
                  : "Post homework and your students see it immediately."
              }
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {homework.map((item) => {
                const total = enrolledByOffering.get(item.courseOfferingId) ?? 0;
                const submitted = item._count.submissions;
                const tone = dueDateTone(item.dueDate, today);
                return (
                  <li
                    key={item.id}
                    className="relative flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <Link
                      href={`/tutor/homework/${item.id}`}
                      className="absolute inset-0 rounded-lg"
                      aria-label={`Open ${item.title}`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary">
                        {item.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-sm text-secondary">
                        {item.courseOffering.subject.name} ·{" "}
                        <span className="inline-flex items-center gap-1.5 align-middle">
                          <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                          {item.courseOffering.subject.gradeLevel.label}
                        </span>{" "}
                        ·{" "}
                        <span className={cn("inline-flex items-center gap-1", DUE_TONE_CLASS[tone])}>
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          Due {formatDate(item.dueDate)}
                        </span>
                      </p>
                      {item.description && (
                        <p className="mt-1 text-sm text-secondary">
                          {item.description}
                        </p>
                      )}
                    </div>
                    <div className="relative z-10 flex items-center gap-2">
                      {status === "archived" && (
                        <>
                          <Badge tone="neutral">Archived</Badge>
                          <ActionButton
                            action={restoreHomework}
                            fields={{ id: item.id }}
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
                        action={deleteHomework}
                        fields={{ id: item.id }}
                        label="Delete"
                        icon="delete"
                        variant="danger"
                        confirm={`Delete "${item.title}"?`}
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
