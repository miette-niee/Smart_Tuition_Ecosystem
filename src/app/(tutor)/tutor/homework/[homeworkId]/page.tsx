import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getHomeworkOverviewForTutor, getTutorId } from "@/services/queries/tutor";
import { HomeworkOverviewContent } from "./HomeworkOverviewContent";

export default async function TutorHomeworkOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ homeworkId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { homeworkId } = await params;
  const { status } = await searchParams;

  const homework = await getHomeworkOverviewForTutor(tutorId, homeworkId);
  if (!homework) notFound();

  return (
    <HomeworkOverviewContent
      homework={homework}
      status={status}
      backHref="/tutor/homework"
      backLabel="Homework"
    />
  );
}
