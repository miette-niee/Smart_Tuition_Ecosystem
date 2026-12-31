import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { listSubjects } from "@/services/queries/common";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { AssignSubjectForm } from "./AssignSubjectForm";

export default async function AssignSubjectPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const { userId } = await params;

  const [tutor, allSubjects] = await Promise.all([
    prisma.tutorProfile.findUnique({
      where: { userId },
      select: { id: true, user: { select: { name: true } }, subjects: { select: { subjectId: true } } },
    }),
    listSubjects(),
  ]);
  if (!tutor) notFound();

  const assignedSubjectIds = new Set(tutor.subjects.map((row) => row.subjectId));

  const standards = [
    ...new Map(
      allSubjects.map((subject) => [
        subject.gradeLevel.id,
        { value: subject.gradeLevel.id, label: subject.gradeLevel.label, sortOrder: subject.gradeLevel.sortOrder },
      ]),
    ).values(),
  ]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ value, label }) => ({ value, label }));

  const subjectsByStandard = allSubjects.reduce<
    Record<string, { id: string; name: string; alreadyTaught: boolean }[]>
  >((acc, subject) => {
    const key = subject.gradeLevel.id;
    (acc[key] ??= []).push({
      id: subject.id,
      name: subject.name,
      alreadyTaught: assignedSubjectIds.has(subject.id),
    });
    return acc;
  }, {});

  return (
    <>
      <PageHeader
        back={
          <Link
            href={`/admin/users/${userId}`}
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {tutor.user.name}
          </Link>
        }
        title="Assign Subject"
        description={`Choose what ${tutor.user.name} can teach — pick a Standard, then tick every subject at that Standard to hand over.`}
      />

      <Card>
        <CardHeader title="Standard and Subjects" />
        <CardBody>
          <AssignSubjectForm
            tutorId={tutor.id}
            userId={userId}
            standards={standards}
            subjectsByStandard={subjectsByStandard}
          />
        </CardBody>
      </Card>
    </>
  );
}
