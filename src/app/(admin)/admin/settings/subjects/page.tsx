import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getLookupTables, getSettings } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { SubjectsByLevel } from "../SubjectsByLevel";
import { AddSubjectButton } from "../AddSubjectButton";

export default async function SubjectsSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const [{ subjects }, lookups] = await Promise.all([getSettings(), getLookupTables()]);
  const gradeLevelOptions = lookups.gradeLevels
    .filter((level) => level.isActive)
    .map((level) => ({ id: level.id, label: level.label }));

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Subjects" }]} />
        }
        title="Subjects"
        description="The fee is the subject’s list price for a term. Saving it updates every class of that subject; service tax is added when the invoice is raised."
      />

      <Card>
        <CardHeader title="Subjects" action={<AddSubjectButton gradeLevelOptions={gradeLevelOptions} />} />
        <CardBody className="flex flex-col gap-4">
          {subjects.length === 0 ? (
            <EmptyState
              title="No Subjects Yet"
              description="Add one before tutors can create classes."
            />
          ) : (
            <SubjectsByLevel
              gradeLevelOptions={gradeLevelOptions}
              subjects={subjects.map((subject) => ({
                id: subject.id,
                name: subject.name,
                code: subject.code,
                feePerTerm: Number(subject.feePerTerm),
                gradeLevelId: subject.gradeLevelId,
                gradeLevelLabel: subject.gradeLevel.label,
                offeringCount: subject._count.offerings,
                description: subject.description,
                syllabus: subject.syllabus,
              }))}
            />
          )}
        </CardBody>
      </Card>
    </>
  );
}
