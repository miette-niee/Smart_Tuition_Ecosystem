import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getHomeworkForEdit, getTutorId } from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { BackButton } from "@/components/ui/BackButton";
import { HomeworkForm } from "../../HomeworkForm";

export default async function EditHomeworkPage({
  params,
}: {
  params: Promise<{ homeworkId: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { homeworkId } = await params;

  const homework = await getHomeworkForEdit(tutorId, homeworkId);
  if (!homework) notFound();

  const returnTo = `/tutor/homework/${homeworkId}`;

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back to homework" fallbackHref={returnTo} />
        }
        title="Edit Homework"
        description="Changes apply immediately — students already looking at this see the update on their next visit."
      />

      <Card>
        <CardHeader title="Homework Details" />
        <CardBody>
          <HomeworkForm classOptions={[]} returnTo={returnTo} existing={homework} />
        </CardBody>
      </Card>
    </>
  );
}
