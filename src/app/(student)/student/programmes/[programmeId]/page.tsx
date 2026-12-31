import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getProgrammeDetail, getProgrammeProgressMap, getStudentEnrolment } from "@/services/queries/programmes";
import { getStudentId } from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { BackButton } from "@/components/ui/BackButton";
import { cn } from "@/lib/cn";

export default async function StudentProgrammeDetailPage({
  params,
}: {
  params: Promise<{ programmeId: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const { programmeId } = await params;
  const studentId = await getStudentId(user.id);

  const programme = await getProgrammeDetail(programmeId);
  if (!programme || programme.status !== "PUBLISHED") notFound();

  const [enrolment, progressMap] = await Promise.all([
    getStudentEnrolment(studentId, programmeId),
    getProgrammeProgressMap(studentId, programmeId),
  ]);

  const totalLessons = programme.levels.reduce(
    (sum, level) => sum + level.modules.reduce((s, m) => s + m.lessons.length, 0),
    0,
  );
  const completedLessons = [...progressMap.values()].filter((p) => p.status === "COMPLETED").length;

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back to Programmes" fallbackHref="/student/programmes" />
        } title={programme.name} description={programme.description} />

      {!enrolment || enrolment.status !== "ACTIVE" ? (
        <Card>
          <CardBody>
            <p className="text-sm text-secondary">
              You&apos;re not enrolled in this programme yet — enrol from the{" "}
              <Link href="/student/programmes" className="text-primary hover:underline">
                Programmes
              </Link>{" "}
              page to start tracking progress.
            </p>
          </CardBody>
        </Card>
      ) : (
        <p className="text-sm text-secondary">
          {completedLessons} of {totalLessons} lesson{totalLessons === 1 ? "" : "s"} complete
        </p>
      )}

      {programme.levels.map((level) => (
        <Card key={level.id}>
          <CardHeader title={level.name} description={level.description ?? undefined} />
          <CardBody className="flex flex-col gap-8">
            {level.modules.map((module, moduleIndex) => (
              <div key={module.id}>
                <p className="text-sm font-medium text-primary">
                  {moduleIndex + 1}. {module.name}
                </p>
                <ul className="mt-2 flex flex-col gap-2">
                  {module.lessons.map((lesson) => {
                    const done = progressMap.get(lesson.id)?.status === "COMPLETED";
                    return (
                      <li
                        key={lesson.id}
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3",
                          enrolment?.status === "ACTIVE" && "transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                        )}
                      >
                        {enrolment?.status === "ACTIVE" ? (
                          <Link
                            href={`/student/programmes/${programmeId}/lessons/${lesson.id}`}
                            className="text-sm text-primary hover:underline"
                          >
                            {lesson.title}
                          </Link>
                        ) : (
                          <span className="text-sm text-primary">{lesson.title}</span>
                        )}
                        <div className="flex h-9 items-center gap-2">
                          {done ? (
                            <Badge tone="success">
                              <Check className="mr-1 inline h-3 w-3" aria-hidden />
                              Complete
                            </Badge>
                          ) : enrolment?.status === "ACTIVE" ? (
                            <Link href={`/student/programmes/${programmeId}/lessons/${lesson.id}`}>
                              <Button type="button" variant="success" size="sm" icon={ArrowRight}>
                                Start
                              </Button>
                            </Link>
                          ) : (
                            <Badge tone="neutral">Not started</Badge>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </CardBody>
        </Card>
      ))}
    </>
  );
}
