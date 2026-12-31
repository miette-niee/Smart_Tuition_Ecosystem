import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorOfferings } from "@/services/queries/tutor";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { BackButton } from "@/components/ui/BackButton";
import { HomeworkForm } from "../HomeworkForm";

export default async function NewHomeworkPage({
  searchParams,
}: {
  searchParams: Promise<{ courseOfferingId?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const offerings = await getTutorOfferings(tutorId);
  const { courseOfferingId } = await searchParams;

  const classOptions = offerings.map((offering) => ({
    value: offering.id,
    name: courseOfferingDisplayName(offering.name, offering.subject.name),
    time: `${DAY_NAMES[offering.dayOfWeek]} ${formatTimeRange(offering.startTime, offering.endTime)}`,
    gradeLevel: offering.subject.gradeLevel.label,
    subjectId: offering.subject.id,
    gradeLevelId: offering.subject.gradeLevel.id,
  }));

  const returnTo = courseOfferingId
    ? `/tutor/classes/${courseOfferingId}?tab=classwork`
    : "/tutor/homework";

  return (
    <>
      <PageHeader
        back={
          <BackButton
            label={courseOfferingId ? "Back to class" : "Homework"}
            fallbackHref={returnTo}
          />
        }
        title="New Homework"
        description="Everyone enrolled in the class sees this straight away."
      />

      <Card>
        <CardHeader title="Homework Details" />
        <CardBody>
          <HomeworkForm
            classOptions={classOptions}
            initialCourseOfferingId={courseOfferingId}
            returnTo={returnTo}
          />
        </CardBody>
      </Card>
    </>
  );
}
