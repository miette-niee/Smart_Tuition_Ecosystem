import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorOfferings } from "@/services/queries/tutor";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { BackButton } from "@/components/ui/BackButton";
import { LiveQuizForm } from "./LiveQuizForm";

export default async function NewLiveQuizPage({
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
    : "/tutor";

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back to class" fallbackHref={returnTo} />
        }
        title="New Live Quiz"
        description="A Kahoot-style round you host live — everyone answers the same question at once, racing the clock for points."
      />

      <Card>
        <CardHeader title="Live Quiz Details" />
        <CardBody>
          <LiveQuizForm
            classOptions={classOptions}
            initialCourseOfferingId={courseOfferingId}
            returnTo={returnTo}
          />
        </CardBody>
      </Card>
    </>
  );
}
