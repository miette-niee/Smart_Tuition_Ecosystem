import { ProgrammeCategory } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { signQuizEntryFor } from "@/content/sign-quiz";
import { SIGN_FINAL_TEST } from "@/content/sign-quiz/final-test";
import type { QuizSign } from "@/lib/signQuizQuestions";

const MIN_SIGN_QUIZ_IMAGES = 2;

export async function listProgrammes(category?: ProgrammeCategory) {
  return prisma.programme.findMany({
    where: { status: "PUBLISHED", ...(category ? { category } : {}) },
    select: {
      id: true,
      category: true,
      name: true,
      description: true,
      targetAge: true,
      targetGrade: true,
      version: true,
      _count: { select: { levels: true, enrolments: true } },
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

export async function getProgrammeDetail(programmeId: string) {
  return prisma.programme.findUnique({
    where: { id: programmeId },
    include: {
      levels: {
        orderBy: { sortOrder: "asc" },
        include: {
          modules: {
            orderBy: { sortOrder: "asc" },
            include: {
              lessons: {
                orderBy: { sortOrder: "asc" },
                select: {
                  id: true,
                  title: true,
                  sortOrder: true,
                  status: true,
                  _count: { select: { activities: true, assessments: true } },
                },
              },
            },
          },
        },
      },
    },
  });
}

export async function getLessonDetail(lessonId: string) {
  return prisma.programmeLesson.findUnique({
    where: { id: lessonId },
    include: {
      activities: { orderBy: { sortOrder: "asc" } },
      assessments: { orderBy: { createdAt: "asc" } },
      module: { select: { name: true, level: { select: { name: true, programmeId: true } } } },
    },
  });
}

export async function getAssessmentSubmissions(assessmentIds: string[], studentId: string) {
  if (assessmentIds.length === 0) return new Map();
  const rows = await prisma.programmeAssessmentSubmission.findMany({
    where: { assessmentId: { in: assessmentIds }, studentId },
  });
  return new Map(rows.map((row) => [row.assessmentId, row]));
}

export async function getStudentEnrolment(studentId: string, programmeId: string) {
  return prisma.programmeEnrolment.findUnique({
    where: { studentId_programmeId: { studentId, programmeId } },
  });
}

export async function listStudentEnrolments(studentId: string) {
  return prisma.programmeEnrolment.findMany({
    where: { studentId, status: "ACTIVE" },
    include: { programme: { select: { id: true, category: true, name: true, description: true } } },
    orderBy: { enrolledAt: "desc" },
  });
}

export async function getProgrammeProgressMap(studentId: string, programmeId: string) {
  const rows = await prisma.programmeProgress.findMany({
    where: { studentId, programmeId },
  });
  return new Map(rows.map((row) => [row.lessonId ?? "programme", row]));
}

export async function listCareerFields() {
  return prisma.careerField.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });
}

export async function listUniversityProgrammes(careerFieldId?: string) {
  return prisma.universityProgramme.findMany({
    where: { status: "PUBLISHED", ...(careerFieldId ? { careerFieldId } : {}) },
    include: { careerField: { select: { label: true } } },
    orderBy: { courseName: "asc" },
  });
}

export async function getInterestQuestions() {
  return prisma.interestQuestion.findMany({
    where: { isActive: true },
    orderBy: [{ dimension: "asc" }, { sortOrder: "asc" }],
  });
}

export async function getLatestInterestProfile(studentId: string) {
  return prisma.interestProfile.findFirst({
    where: { studentId },
    orderBy: { generatedAt: "desc" },
  });
}

export async function getProgrammeForEditing(programmeId: string) {
  return prisma.programme.findUnique({
    where: { id: programmeId },
    select: {
      id: true,
      category: true,
      name: true,
      description: true,
      targetAge: true,
      targetGrade: true,
      prerequisites: true,
      learningObjectives: true,
      status: true,
      version: true,
      levels: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          modules: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              name: true,
              description: true,
              lessons: {
                orderBy: { sortOrder: "asc" },
                select: {
                  id: true,
                  title: true,
                  body: true,
                  assessments: {
                    orderBy: { createdAt: "asc" },
                    select: {
                      id: true,
                      title: true,
                      instructions: true,
                      questions: true,
                      randomizeOrder: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
}

async function getProgrammeLessonImages(programmeId: string, excludeLessonId: string) {
  const lessons = await prisma.programmeLesson.findMany({
    where: { id: { not: excludeLessonId }, status: "PUBLISHED", module: { level: { programmeId } } },
    select: { images: true },
  });
  const bySrc = new Map<string, { src: string; title: string; description: string }>();
  for (const lesson of lessons) {
    if (!Array.isArray(lesson.images)) continue;
    for (const image of lesson.images as unknown as { src: string; title: string; description: string }[]) {
      if (!bySrc.has(image.src)) bySrc.set(image.src, image);
    }
  }
  return [...bySrc.values()];
}

export async function getSignQuiz(
  programmeId: string,
  lesson: { id: string; title: string; images: unknown; assessments: unknown[] },
): Promise<{ signs: QuizSign[]; questionLimit?: number } | null> {
  if (lesson.title === SIGN_FINAL_TEST.lessonTitle) {
    const signs = (await getProgrammeLessonImages(programmeId, lesson.id)).flatMap((image) => {
      const entry = signQuizEntryFor(image.src);
      return entry ? [{ ...image, ...entry }] : [];
    });
    if (signs.length >= MIN_SIGN_QUIZ_IMAGES) {
      return { signs, questionLimit: SIGN_FINAL_TEST.questionCount };
    }
  }
  if (lesson.assessments.length > 0 || !Array.isArray(lesson.images)) return null;
  const signs = (lesson.images as QuizSign[]).map((image) => ({ ...image, ...signQuizEntryFor(image.src) }));
  return signs.length >= MIN_SIGN_QUIZ_IMAGES ? { signs } : null;
}
