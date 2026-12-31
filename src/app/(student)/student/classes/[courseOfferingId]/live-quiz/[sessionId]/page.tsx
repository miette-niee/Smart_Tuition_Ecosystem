import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole, requireStudentProfile } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { BackButton } from "@/components/ui/BackButton";
import { LiveQuizPlay } from "./LiveQuizPlay";

export default async function StudentLiveQuizPage({
  params,
}: {
  params: Promise<{ courseOfferingId: string; sessionId: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const student = await requireStudentProfile(user.id);
  const { courseOfferingId, sessionId } = await params;

  const session = await prisma.liveQuizSession.findUnique({
    where: { id: sessionId },
    select: { id: true, liveQuiz: { select: { title: true, courseOfferingId: true } } },
  });
  if (!session || session.liveQuiz.courseOfferingId !== courseOfferingId) notFound();

  const enrolled = await prisma.enrolment.findFirst({
    where: { studentId: student.id, status: "ACTIVE", courseOfferingId },
    select: { id: true },
  });
  if (!enrolled) notFound();

  const returnTo = `/student/classes/${courseOfferingId}?tab=classwork`;

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back to class" fallbackHref={returnTo} />
        } title={session.liveQuiz.title} description="Answer fast — points drop the longer you take." />

      <LiveQuizPlay sessionId={session.id} />
    </>
  );
}
