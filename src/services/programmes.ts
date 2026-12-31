import type { ProgrammeCategory } from "@prisma/client";

export const PROGRAMME_CATEGORY_OPTIONS: { value: ProgrammeCategory; label: string }[] = [
  { value: "IT", label: "IT & Programming" },
  { value: "MULTIMEDIA", label: "Multimedia & Digital Creative" },
  { value: "UNIVERSITY_CAREER", label: "University & Career Exploration" },
  { value: "DRIVING", label: "KPP Driving Theory Test" },
];

export const PROGRAMME_CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  PROGRAMME_CATEGORY_OPTIONS.map((option) => [option.value, option.label]),
);

export const programmeContentField = {
  lessonTitle: (lessonId: string) => `lessonTitle-${lessonId}`,
  lessonBody: (lessonId: string) => `lessonBody-${lessonId}`,
  quizTitle: (quizId: string) => `quizTitle-${quizId}`,
  quizInstructions: (quizId: string) => `quizInstructions-${quizId}`,
  quizRandomize: (quizId: string) => `quizRandomize-${quizId}`,
  quizQuestions: (quizId: string) => `quizQuestions-${quizId}`,
  questionImage: (questionId: string) => `image-${questionId}`,
} as const;
