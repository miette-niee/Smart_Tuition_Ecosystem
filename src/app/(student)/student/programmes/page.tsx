import Link from "next/link";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listProgrammes, listStudentEnrolments } from "@/services/queries/programmes";
import { getStudentId } from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { enrolInProgramme } from "@/services/actions/programmes";
import { PROGRAMME_CATEGORY_LABEL } from "@/services/programmes";

export default async function StudentProgrammesPage() {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);

  const [programmes, enrolments] = await Promise.all([listProgrammes(), listStudentEnrolments(studentId)]);
  const enrolledIds = new Set(enrolments.map((e) => e.programme.id));

  const byCategory = new Map<string, typeof programmes>();
  for (const programme of programmes) {
    const list = byCategory.get(programme.category) ?? [];
    list.push(programme);
    byCategory.set(programme.category, list);
  }

  return (
    <>
      <PageHeader
        title="Programmes"
        description="Structured learning outside your regular classes — IT, Multimedia, University & Career Exploration, and Driving Theory."
      />

      {programmes.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState title="Nothing Published Yet" description="Check back once the center opens a programme." />
          </CardBody>
        </Card>
      ) : (
        [...byCategory.entries()].map(([category, list]) => (
          <Card key={category}>
            <CardHeader title={PROGRAMME_CATEGORY_LABEL[category] ?? category} />
            <CardBody className="flex flex-col gap-3">
              {list.map((programme) => (
                <div
                  key={programme.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                >
                  <div className="min-w-0">
                    <Link href={`/student/programmes/${programme.id}`} className="font-medium text-primary hover:underline">
                      {programme.name}
                    </Link>
                    <p className="mt-0.5 text-sm text-secondary">{programme.description}</p>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-secondary">
                      {programme.targetGrade && <Badge tone="neutral">{programme.targetGrade}</Badge>}
                      <span>{programme._count.levels} level{programme._count.levels === 1 ? "" : "s"}</span>
                    </div>
                  </div>
                  {enrolledIds.has(programme.id) ? (
                    <Link href={`/student/programmes/${programme.id}`}>
                      <Button type="button" variant="secondary" size="sm">
                        Continue
                      </Button>
                    </Link>
                  ) : (
                    <ActionButton
                      action={enrolInProgramme}
                      fields={{ programmeId: programme.id }}
                      label="Enrol"
                      icon="add"
                      variant="success"
                      size="sm"
                    />
                  )}
                </div>
              ))}
            </CardBody>
          </Card>
        ))
      )}
    </>
  );
}
