import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getQuizForEdit, getTutorId } from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { BackButton } from "@/components/ui/BackButton";
import { QuizForm } from "../../new/QuizForm";
import type { QuizQuestion } from "@/services/quiz";

export default async function EditQuizPage({
  params,
}: {
  params: Promise<{ quizId: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { quizId } = await params;

  const quiz = await getQuizForEdit(tutorId, quizId);
  if (!quiz) notFound();

  const returnTo = `/tutor/quizzes/${quizId}`;

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back to quiz" fallbackHref={returnTo} />
        }
        title="Edit Quiz"
        description="Changes apply immediately — students already looking at this see the update on their next visit."
      />

      <QuizForm
        classOptions={[]}
        returnTo={returnTo}
        existing={{ ...quiz, questions: quiz.questions as unknown as QuizQuestion[] }}
      />
    </>
  );
}
