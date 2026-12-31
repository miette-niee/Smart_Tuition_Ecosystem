import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getLiveQuizForEdit } from "@/services/queries/liveQuiz";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { BackButton } from "@/components/ui/BackButton";
import { LiveQuizForm } from "../../new/LiveQuizForm";
import type { LiveQuizQuestion } from "@/services/liveQuiz";

export default async function EditLiveQuizPage({
  params,
}: {
  params: Promise<{ liveQuizId: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const { liveQuizId } = await params;

  const liveQuiz = await getLiveQuizForEdit(liveQuizId, user);
  if (!liveQuiz) notFound();

  const returnTo = `/tutor/live-quizzes/${liveQuizId}/host`;

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back to live quiz" fallbackHref={returnTo} />
        }
        title="Edit Live Quiz"
        description="Changes apply the next time you host this deck — a session already running keeps whatever it started with."
      />

      <Card>
        <CardHeader title="Live Quiz Details" />
        <CardBody>
          <LiveQuizForm
            classOptions={[]}
            returnTo={returnTo}
            existing={{ ...liveQuiz, questions: liveQuiz.questions as unknown as LiveQuizQuestion[] }}
          />
        </CardBody>
      </Card>
    </>
  );
}
