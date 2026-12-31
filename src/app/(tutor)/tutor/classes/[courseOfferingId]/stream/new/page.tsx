import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getClassOverviewForTutor, getTutorId, getTutorOfferings } from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";
import { PostComposer } from "@/app/(student)/student/classes/[courseOfferingId]/PostComposer";

export default async function NewClassPostPage({
  params,
}: {
  params: Promise<{ courseOfferingId: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { courseOfferingId } = await params;

  const overview = await getClassOverviewForTutor(tutorId, courseOfferingId);
  if (!overview) notFound();

  const allOfferings = await getTutorOfferings(tutorId);
  const siblingOfferings = allOfferings
    .filter((offering) => offering.id !== courseOfferingId)
    .map((offering) => ({
      value: offering.id,
      name: courseOfferingDisplayName(offering.name, offering.subject.name),
      time: `${DAY_NAMES[offering.dayOfWeek]} ${formatTimeRange(offering.startTime, offering.endTime)}`,
      gradeLevel: offering.subject.gradeLevel.label,
      gradeLevelId: offering.subject.gradeLevel.id,
      subjectName: offering.subject.name,
    }));

  const returnTo = `/tutor/classes/${courseOfferingId}?tab=stream`;

  return (
    <>
      <PageHeader
        back={
          <Link
            href={returnTo}
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Stream
          </Link>
        }
        title="Post to the Class"
        description={courseOfferingDisplayName(overview.name, overview.subjectName)}
      />

      <Card>
        <CardBody>
          <PostComposer
            courseOfferingId={courseOfferingId}
            viewerName={user.name}
            returnTo={returnTo}
            currentSubjectName={overview.subjectName}
            currentGradeLevelId={overview.gradeLevelId}
            siblingOfferings={siblingOfferings}
          />
        </CardBody>
      </Card>
    </>
  );
}
