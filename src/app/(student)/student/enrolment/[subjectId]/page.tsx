import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getStudentId, getSubjectDetail } from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SlotPicker } from "./SlotPicker";
import { ContentBlocks } from "@/components/feature/ContentBlocks";
import { SubjectBackdrop, subjectTintStyle } from "@/components/feature/SubjectPattern";
import { getPageContent } from "@/services/queries/content";

export default async function SubjectPage({
  params,
}: {
  params: Promise<{ subjectId: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const { subjectId } = await params;

  const subject = await getSubjectDetail(studentId, subjectId);
  if (!subject) notFound();

  const copy = await getPageContent(
    ["student.subject", "student.subject.syllabus"],
    {
      subject: subject.name,
      gradeLevel: subject.gradeLabel,
      topicCount: subject.syllabus.length,
    },
  );
  const chooser = copy.get("student.subject")!;
  const syllabus = copy.get("student.subject.syllabus")!;

  return (
    <>
      <Link
        href="/student/enrolment"
        className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        All subjects
      </Link>

      <div
        style={subjectTintStyle(subject.name)}
        className="relative overflow-hidden rounded-lg border border-border bg-bg px-4 py-5"
      >
        <SubjectBackdrop subjectName={subject.name} />
        <div className="relative">
          <PageHeader
            pinned={false}
            title={subject.name}
            description={`${subject.gradeLabel} · ${subject.code}`}
          />
        </div>
      </div>

      <ContentBlocks
        pageKey="student.subject"
        tokens={{ subject: subject.name, gradeLevel: subject.gradeLabel }}
      />

      <Card>
        <CardHeader
          title={chooser.title}
          description={chooser.subtitle}
        />
        <CardBody>
          {subject.slots.length === 0 ? (
            <EmptyState
              title="No Classes Scheduled"
              description="The center has not opened a class for this subject yet."
            />
          ) : (
            <SlotPicker
              subjectName={subject.name}
              slots={subject.slots}
              existingSchedule={subject.existingSchedule}
              enrolledElsewhereId={subject.enrolledElsewhereId}
              pendingChangeRequest={subject.pendingChangeRequest}
            />
          )}
        </CardBody>
      </Card>

      <div className="flex flex-col gap-6 lg:flex-row">
        {subject.description && (
          <Card className="lg:flex-1">
            <CardHeader title="About This Course" />
            <CardBody>
              <p className="text-sm text-secondary">{subject.description}</p>
            </CardBody>
          </Card>
        )}

        {subject.syllabus.length > 0 && (
          <Card className="lg:flex-1">
            <CardHeader
              title={syllabus.title}
              description={syllabus.subtitle}
            />
            <CardBody>
              <ol className="flex flex-col">
                {subject.syllabus.map((topic, index) => {
                  const last = index === subject.syllabus.length - 1;
                  return (
                    <li key={topic} className="flex gap-3">
                      <div
                        className="flex flex-col items-center"
                        aria-hidden
                      >
                        <span className="mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-secondary bg-bg" />
                        {!last && (
                          <span className="w-px flex-1 bg-border" />
                        )}
                      </div>
                      <div className={cn("min-w-0", last ? "pb-0" : "pb-5")}>
                        <p className="text-xs font-medium text-secondary">
                          Topic {index + 1}
                        </p>
                        <p className="mt-0.5 text-sm text-primary">{topic}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </CardBody>
          </Card>
        )}

        <Card className="lg:flex-1">
          <CardHeader title="Not Sure Yet?" />
          <CardBody className="flex flex-col items-start gap-3">
            <p className="text-sm text-secondary">
              Your timetable shows what you already have booked each week,
              which makes it easier to see where this would fit.
            </p>
            <Link href="/student/timetable">
              <Button variant="secondary" size="sm">
                Open my timetable
              </Button>
            </Link>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
