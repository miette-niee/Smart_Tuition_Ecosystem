import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getAssessmentSubmissions,
  getLessonDetail,
  getProgrammeLessonImages,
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
import { LessonImageGallery, type LessonImage } from "@/components/feature/LessonImageGallery";
import { signQuizEntryFor } from "@/content/sign-quiz";
import { SIGN_FINAL_TEST } from "@/content/sign-quiz/final-test";
import { SignQuiz } from "@/components/feature/SignQuiz";
import { PlateColorGuide } from "@/components/feature/PlateColorGuide";
import type { QuizQuestion } from "@/services/quiz";
import { markLessonComplete } from "@/services/actions/programmes";

const MIN_SIGN_QUIZ_IMAGES = 2;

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
  const quizQuestions = quiz ? (quiz.questions as unknown as QuizQuestion[]) : null;
  const quizSubmission = quiz ? submissions.get(quiz.id) : undefined;
  const lessonImages = Array.isArray(lesson.images) ? (lesson.images as unknown as LessonImage[]) : [];
  const quizImages = lessonImages.map((image) => ({ ...image, ...signQuizEntryFor(image.src) }));
  const isFinalTest = lesson.title === SIGN_FINAL_TEST.lessonTitle;
  const finalTestSigns = isFinalTest
    ? (await getProgrammeLessonImages(programmeId, lessonId)).flatMap((image) => {
        const entry = signQuizEntryFor(image.src);
        return entry ? [{ ...image, ...entry }] : [];
      })
    : [];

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
        {isFinalTest && finalTestSigns.length >= MIN_SIGN_QUIZ_IMAGES ? (
          <SignQuiz
            images={finalTestSigns}
            questionLimit={SIGN_FINAL_TEST.questionCount}
            programmeId={programmeId}
            lessonId={lessonId}
            done={done}
          >
            <div className="whitespace-pre-line text-sm leading-relaxed text-primary">{lesson.body}</div>
          </SignQuiz>
        ) : quiz && quizQuestions ? (
          quizSubmission ? (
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
                answers={quizSubmission.answers as Record<string, number | number[] | string>}
              />
            </div>
          ) : (
            <TakeQuizPanel
              assessmentId={quiz.id}
              programmeId={programmeId}
              questions={quizQuestions}
              randomizeOrder={quiz.randomizeOrder}
              description={lesson.body}
            />
          )
        ) : quizImages.length >= MIN_SIGN_QUIZ_IMAGES ? (
          <SignQuiz images={quizImages} programmeId={programmeId} lessonId={lessonId} done={done}>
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
