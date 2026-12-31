import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorOfferings } from "@/services/queries/tutor";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { BackButton } from "@/components/ui/BackButton";
import { QuizForm } from "./QuizForm";

export default async function NewQuizPage({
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
    : "/tutor/quizzes";

  return (
    <>
      <PageHeader
        back={
          <BackButton
            label={courseOfferingId ? "Back to class" : "Quizzes"}
            fallbackHref={returnTo}
          />
        }
        title="New Quiz"
        description="Multiple choice. Mark the correct option for each question."
      />

      <QuizForm
        classOptions={classOptions}
        initialCourseOfferingId={courseOfferingId}
        returnTo={returnTo}
      />
    </>
  );
}
