import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getAssessmentSubmissions,
  getLessonDetail,
  getSignQuiz,
  getStudentEnrolment,
} from "@/services/queries/programmes";
import { getStudentId } from "@/services/queries/student";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { BackButton } from "@/components/ui/BackButton";
import { ActionButton } from "@/components/feature/ActionForm";
import { TakeQuizPanel } from "@/components/feature/TakeQuizPanel";
import { QuizAnswerReview } from "@/components/feature/QuizAnswerReview";
import { LessonImageGallery } from "@/components/feature/LessonImageGallery";
import { SignQuiz } from "@/components/feature/SignQuiz";
import { PlateColorGuide } from "@/components/feature/PlateColorGuide";
import { checkedAnswer, withoutAnswers, type QuizAnswer, type QuizQuestion } from "@/services/quiz";
import { markLessonComplete } from "@/services/actions/programmes";

export default async function StudentLessonPage({
  params,
}: {
  params: Promise<{ programmeId: string; lessonId: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const { programmeId, lessonId } = await params;
  const studentId = await getStudentId(user.id);

  const lesson = await getLessonDetail(lessonId);
  if (!lesson || lesson.status !== "PUBLISHED" || lesson.module.level.programmeId !== programmeId) {
    notFound();
  }

  const enrolment = await getStudentEnrolment(studentId, programmeId);
  if (!enrolment || enrolment.status !== "ACTIVE") {
    notFound();
  }

  const [progress, submissions] = await Promise.all([
    prisma.programmeProgress.findFirst({
      where: { studentId, programmeId, lessonId },
      select: { status: true },
    }),
    getAssessmentSubmissions(
      lesson.assessments.map((a) => a.id),
      studentId,
    ),
  ]);
  const done = progress?.status === "COMPLETED";

  const quiz = lesson.assessments[0];
  const quizQuestions = quiz ? (quiz.questions as unknown as QuizQuestion[]) : [];
  const signQuiz = await getSignQuiz(programmeId, lesson);
  const quizSubmission = quiz ? submissions.get(quiz.id) : undefined;
  const quizAnswers = (quizSubmission?.answers ?? {}) as Record<string, QuizAnswer>;
  const checkedAnswers = Object.fromEntries(
    quizQuestions
      .filter((question) => quizAnswers[question.id] !== undefined)
      .map((question) => [question.id, checkedAnswer(question, quizAnswers[question.id])]),
  );

  const lessonContent = (
    <>
      <div className="whitespace-pre-line text-sm leading-relaxed text-primary">
        {lesson.body ?? "This lesson doesn't have any content yet."}
      </div>
      {lesson.title === "Plate Colour Schemes & State Prefixes" && <PlateColorGuide />}
      <LessonImageGallery images={lesson.images} />
    </>
  );

  return (
    <>
      <PageHeader
        back={
          <BackButton
            label={`Back to ${lesson.module.level.name}`}
            fallbackHref={`/student/programmes/${programmeId}`}
          />
        } title={lesson.title} description={`${lesson.module.level.name} · ${lesson.module.name}`} />

      <div className="flex flex-col gap-4">
        {signQuiz?.questionLimit ? (
          <SignQuiz
            images={signQuiz.signs}
            questionLimit={signQuiz.questionLimit}
            programmeId={programmeId}
            lessonId={lessonId}
            done={done}
          >
            <div className="whitespace-pre-line text-sm leading-relaxed text-primary">{lesson.body}</div>
          </SignQuiz>
        ) : quiz ? (
          quizSubmission?.status === "SUBMITTED" ? (
            <div className="flex flex-col gap-4">
              {lesson.body && (
                <div className="whitespace-pre-line text-sm leading-relaxed text-primary">{lesson.body}</div>
              )}
              <LessonImageGallery images={lesson.images} />
              <div className="flex justify-end border-t border-border pt-4">
                <Badge tone="success">
                  <Check className="mr-1 inline h-3 w-3" aria-hidden />
                  Complete — scored {quizSubmission.tutorFinalScore ?? 0}/{quizSubmission.maxScoreSnapshot}
                </Badge>
              </div>
              <QuizAnswerReview
                questions={quizQuestions}
                answers={quizAnswers}
              />
            </div>
          ) : (
            <TakeQuizPanel
              assessmentId={quiz.id}
              programmeId={programmeId}
              questions={quizQuestions.map(withoutAnswers)}
              checkedAnswers={checkedAnswers}
              randomizeOrder={quiz.randomizeOrder}
              description={lesson.body}
            />
          )
        ) : signQuiz ? (
          <SignQuiz images={signQuiz.signs} programmeId={programmeId} lessonId={lessonId} done={done}>
            {lessonContent}
          </SignQuiz>
        ) : (
          <div className="flex flex-col gap-4">
            {lessonContent}
            <div className="mt-6 flex justify-end border-t border-border pt-4">
              {done ? (
                <Badge tone="success">
                  <Check className="mr-1 inline h-3 w-3" aria-hidden />
                  Complete
                </Badge>
              ) : (
                <ActionButton
                  action={markLessonComplete}
                  fields={{ programmeId, lessonId }}
                  label="Mark Complete"
                  icon="check"
                  variant="success"
                />
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
