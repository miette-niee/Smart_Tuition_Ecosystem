import Link from "next/link";
import { ArrowRight, Layers, Users } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getStudentId, getSubjectsForStudent } from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { ContentBlocks } from "@/components/feature/ContentBlocks";
import { SubjectBackdrop, subjectTintStyle } from "@/components/feature/SubjectPattern";
import { getPageContent } from "@/services/queries/content";

export default async function StudentEnrolmentPage() {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);

  const { gradeLabel, subjects } = await getSubjectsForStudent(studentId);

  const copy = await getPageContent(
    ["student.enrolment", "student.enrolment.subjects"],
    { gradeLevel: gradeLabel },
  );
  const page = copy.get("student.enrolment")!;
  const list = copy.get("student.enrolment.subjects")!;

  return (
    <>
      <PageHeader title={page.title} description={page.subtitle} />

      <ContentBlocks
        pageKey="student.enrolment"
        tokens={{ gradeLevel: gradeLabel }}
      />

      <div>
        <h2 className="text-lg text-primary">{list.title}</h2>
        {list.subtitle && (
          <p className="mt-1 text-sm text-secondary">{list.subtitle}</p>
        )}
      </div>

      <ContentBlocks
        pageKey="student.enrolment.subjects"
        tokens={{ gradeLevel: gradeLabel }}
      />

      {subjects.length === 0 ? (
        <EmptyState
          title={`No ${gradeLabel} subjects yet`}
          description="The center has not opened any classes for your Standard."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <li key={subject.id}>
              <Link
                style={subjectTintStyle(subject.name)}
                href={`/student/enrolment/${subject.id}`}
                className="relative flex h-full flex-col gap-3 overflow-hidden rounded-lg border border-border bg-bg p-4 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
              >
                <SubjectBackdrop subjectName={subject.name} />

                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-primary">{subject.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-secondary">
                      {subject.code}
                    </p>
                  </div>
                  {subject.enrolled && <Badge tone="success">Enrolled</Badge>}
                </div>

                {subject.description && (
                  <p className="relative line-clamp-3 text-sm text-secondary">
                    {subject.description}
                  </p>
                )}

                <div className="relative mt-auto flex items-center justify-between gap-3 border-t border-secondary/40 pt-3">
                  <span className="flex items-center gap-3 text-xs text-secondary">
                    <MetaItem icon={Layers}>
                      {subject.classCount} class
                      {subject.classCount === 1 ? "" : "es"}
                    </MetaItem>
                    <MetaItem icon={Users}>
                      {subject.seatsLeft === 0
                        ? "Full"
                        : `${subject.seatsLeft} left`}
                    </MetaItem>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-secondary"
                    aria-hidden
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
