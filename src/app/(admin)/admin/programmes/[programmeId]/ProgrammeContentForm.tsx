"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { programmeContentField } from "@/services/programmes";
import { saveProgrammeContent } from "@/services/actions/programmes";
import type { QuizQuestion } from "@/services/quiz";
import {
  QuizQuestionsEditor,
  isQuestionComplete,
  toEditableQuestions,
  type EditableQuestion,
} from "./QuizQuestionsEditor";

export interface ProgrammeQuizDraft {
  id: string;
  title: string;
  instructions: string;
  randomizeOrder: boolean;
  questions: QuizQuestion[];
}

export interface ProgrammeLessonDraft {
  id: string;
  title: string;
  body: string;
  levelName: string;
  moduleName: string;
  quizzes: ProgrammeQuizDraft[];
}

export interface ProgrammeOverviewDraft {
  id: string;
  name: string;
  description: string;
  targetAge: string;
  targetGrade: string;
  prerequisites: string;
  learningObjectives: string;
}

export function ProgrammeContentForm({
  programme,
  lessons,
}: {
  programme: ProgrammeOverviewDraft;
  lessons: ProgrammeLessonDraft[];
}) {
  const [questionsByQuiz, setQuestionsByQuiz] = useState<Record<string, EditableQuestion[]>>(() =>
    Object.fromEntries(
      lessons.flatMap((lesson) =>
        lesson.quizzes.map((quiz) => [quiz.id, toEditableQuestions(quiz.questions)]),
      ),
    ),
  );

  const setQuestions = (quizId: string, next: EditableQuestion[]) =>
    setQuestionsByQuiz((current) => ({ ...current, [quizId]: next }));

  const overview: FormStep = {
    id: "overview",
    title: "Overview",
    description: "What students read before they enrol.",
    fields: ["name", "description", "targetAge", "targetGrade", "prerequisites", "learningObjectives"],
    requiredFields: { name: "a programme name", description: "a description" },
    render: ({ fieldErrors }) => (
      <>
        <input type="hidden" name="programmeId" value={programme.id} />
        <Input label="Name" name="name" required defaultValue={programme.name} error={fieldErrors?.name} />
        <Textarea
          label="Description"
          name="description"
          required
          defaultValue={programme.description}
          hint="The one-paragraph summary students see in the catalogue."
          error={fieldErrors?.description}
        />
        <Input label="Target age" name="targetAge" defaultValue={programme.targetAge} />
        <Input label="Target grade" name="targetGrade" defaultValue={programme.targetGrade} />
        <Textarea
          label="Prerequisites"
          name="prerequisites"
          defaultValue={programme.prerequisites}
          hint="What a student should already know. Leave blank if there are none."
        />
        <Textarea
          label="Learning objectives"
          name="learningObjectives"
          defaultValue={programme.learningObjectives}
          hint="One objective per line."
        />
      </>
    ),
  };

  const lessonStep = (lesson: ProgrammeLessonDraft): FormStep => {
    const titleField = programmeContentField.lessonTitle(lesson.id);
    const bodyField = programmeContentField.lessonBody(lesson.id);

    return {
      id: lesson.id,
      title: lesson.title,
      description: `${lesson.levelName} · ${lesson.moduleName}`,
      fields: [
        titleField,
        bodyField,
        ...lesson.quizzes.flatMap((quiz) => [
          programmeContentField.quizTitle(quiz.id),
          programmeContentField.quizQuestions(quiz.id),
        ]),
      ],
      requiredFields: {
        [titleField]: "the lesson title",
        [bodyField]: "the lesson content",
        ...Object.fromEntries(
          lesson.quizzes.map((quiz) => [programmeContentField.quizTitle(quiz.id), "the quiz title"]),
        ),
      },
      valid: lesson.quizzes.every((quiz) => {
        const questions = questionsByQuiz[quiz.id] ?? [];
        return questions.length > 0 && questions.every(isQuestionComplete);
      }),
      render: ({ fieldErrors }) => (
        <>
          <Input
            label="Lesson title"
            name={titleField}
            required
            defaultValue={lesson.title}
            error={fieldErrors?.[titleField]}
          />
          <Textarea
            label="Lesson content"
            name={bodyField}
            required
            rows={8}
            defaultValue={lesson.body}
            hint="Blank lines separate paragraphs."
            error={fieldErrors?.[bodyField]}
          />

          {lesson.quizzes.map((quiz) => (
            <div key={quiz.id} className="flex flex-col gap-4 border-t border-border pt-4">
              <p className="text-sm font-medium text-primary">Quiz</p>
              <Input
                label="Quiz title"
                name={programmeContentField.quizTitle(quiz.id)}
                required
                defaultValue={quiz.title}
                error={fieldErrors?.[programmeContentField.quizTitle(quiz.id)]}
              />
              <Textarea
                label="Instructions"
                name={programmeContentField.quizInstructions(quiz.id)}
                defaultValue={quiz.instructions}
              />
              <label className="flex items-center gap-2 text-sm text-primary">
                <input
                  type="checkbox"
                  name={programmeContentField.quizRandomize(quiz.id)}
                  defaultChecked={quiz.randomizeOrder}
                  className="h-4 w-4"
                />
                Shuffle questions and answers on every attempt
              </label>

              <QuizQuestionsEditor
                quizId={quiz.id}
                questions={questionsByQuiz[quiz.id] ?? []}
                onChange={(next) => setQuestions(quiz.id, next)}
                error={fieldErrors?.[programmeContentField.quizQuestions(quiz.id)]}
              />
            </div>
          ))}
        </>
      ),
    };
  };

  return (
    <StepForm
      action={saveProgrammeContent}
      steps={[overview, ...lessons.map(lessonStep)]}
      submitLabel="Save Programme"
      submitVariant="success"
      submitIcon={Check}
      title="Could not save the programme"
      hideErrorBanner
      requireDirty
      onCancel={
        <Link href="/admin/programmes">
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    />
  );
}
