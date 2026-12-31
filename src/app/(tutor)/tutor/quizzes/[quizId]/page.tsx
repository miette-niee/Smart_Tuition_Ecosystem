import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getQuizAnalytics } from "@/services/queries/tutor";
import { QuizAnalyticsContent } from "./QuizAnalyticsContent";

export default async function QuizAnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ quizId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { quizId } = await params;
  const { status } = await searchParams;

  const quiz = await getQuizAnalytics(quizId, tutorId);
  if (!quiz) notFound();

  return (
    <QuizAnalyticsContent
      quiz={quiz}
      status={status}
      backHref="/tutor/quizzes"
      backLabel="Quizzes"
    />
  );
}
