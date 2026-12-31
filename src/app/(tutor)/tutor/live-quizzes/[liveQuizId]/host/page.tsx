import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { getLiveQuizForHost } from "@/services/queries/liveQuiz";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { BackButton } from "@/components/ui/BackButton";
import { ActionButton } from "@/components/feature/ActionForm";
import { deleteLiveQuiz } from "@/services/actions/liveQuiz";
import { HostControls } from "./HostControls";

export default async function HostLiveQuizPage({
  params,
}: {
  params: Promise<{ liveQuizId: string }>;
}) {
  const user = await requireRole(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
  const { liveQuizId } = await params;

  const liveQuiz = await getLiveQuizForHost(liveQuizId, user);
  if (!liveQuiz) notFound();

  const session = await prisma.liveQuizSession.findFirst({
    where: { liveQuizId },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true },
  });

  const returnTo = `/tutor/classes/${liveQuiz.courseOfferingId}?tab=classwork`;

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back to class" fallbackHref={returnTo} />
        }
        title={`Host: ${liveQuiz.title}`}
        description="Everyone answers the same question at once, racing the clock — same logic as Kahoot."
        action={
          (!session || session.status === "LOBBY" || session.status === "ENDED") && (
            <div className="flex items-center gap-2">
              <Link href={`/tutor/live-quizzes/${liveQuizId}/edit`}>
                <Button type="button" variant="secondary" icon={Pencil} className="min-w-36">
                  Edit Deck
                </Button>
              </Link>
              <ActionButton
                action={deleteLiveQuiz}
                fields={{ id: liveQuizId }}
                label="Delete Deck"
                icon="delete"
                variant="danger"
                size="md"
                className="min-w-36"
                confirm={`Delete "${liveQuiz.title}"? Every session and score it ever hosted goes with it.`}
              />
            </div>
          )
        }
      />

      <HostControls liveQuizId={liveQuizId} sessionId={session?.id ?? null} title={liveQuiz.title} />
    </>
  );
}
