import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getLiveQuizDiscussData } from "@/services/queries/liveQuiz";
import { PageHeader } from "@/components/ui/PageHeader";
import { BackButton } from "@/components/ui/BackButton";
import { DiscussQuiz } from "./DiscussQuiz";

export default async function DiscussLiveQuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ liveQuizId: string }>;
  searchParams: Promise<{ sessionId?: string }>;
}) {
  const user = await requireRole(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
  const { liveQuizId } = await params;
  const { sessionId } = await searchParams;
  if (!sessionId) notFound();

  const data = await getLiveQuizDiscussData(sessionId, user);
  if (!data) notFound();

  return (
    <>
      <PageHeader
        back={
          <BackButton
            label="Back to Host"
            fallbackHref={`/tutor/live-quizzes/${liveQuizId}/host`}
          />
        }
        title={`Discuss: ${data.title}`}
        description="Most missed first — step through each question with the class."
      />

      <DiscussQuiz stats={data.stats} />
    </>
  );
}
