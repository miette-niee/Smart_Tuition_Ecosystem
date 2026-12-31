import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getClassOverviewForStudent,
  getHomeworkDetailForStudent,
  getStudentId,
} from "@/services/queries/student";
import { startOfToday } from "@/services/queries/common";
import { PageHeader } from "@/components/ui/PageHeader";
import { HomeworkDetailView } from "./HomeworkDetailView";

export default async function HomeworkDetailPage({
  params,
}: {
  params: Promise<{ courseOfferingId: string; homeworkId: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const { courseOfferingId, homeworkId } = await params;

  const overview = await getClassOverviewForStudent(studentId, courseOfferingId);
  if (!overview) notFound();

  const homework = await getHomeworkDetailForStudent(
    courseOfferingId,
    homeworkId,
    studentId,
  );
  if (!homework) notFound();

  return (
    <>
      <PageHeader
        back={
          <Link
            href={`/student/classes/${courseOfferingId}?tab=classwork`}
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {overview.subjectName} Classwork
          </Link>
        } title={homework.title} description={overview.subjectName} />

      <HomeworkDetailView item={homework} today={startOfToday()} />
    </>
  );
}
