import { describe, expect, it } from "vitest";
import { DRIVING_PROGRAMME_CURRICULUM } from "../../prisma/content/driving-programme-curriculum";
import { SIGN_QUIZ_ENTRIES } from "@/content/sign-quiz";
import { answerOf, buildQuestions, type QuizSign } from "@/lib/signQuizQuestions";
import { SIGN_FINAL_TEST } from "@/content/sign-quiz/final-test";

const MIN_DECOYS = 4;

const quizLessons = DRIVING_PROGRAMME_CURRICULUM.flatMap((level) =>
  level.modules.flatMap((module) => module.lessons),
).filter((lesson) => (lesson.images ?? []).length >= 2);

const quizSigns: QuizSign[] = quizLessons.flatMap((lesson) =>
  (lesson.images ?? []).map((image) => ({ ...image, ...SIGN_QUIZ_ENTRIES[image.src] })),
);

describe("sign quiz entries", () => {
  it("gives every quiz sign at least four hand-written wrong answers", () => {
    const missing = quizSigns
      .filter((sign) => (sign.decoys?.length ?? 0) < MIN_DECOYS)
      .map((sign) => sign.src);
    expect(missing).toEqual([]);
  });

  it("only has entries for signs that are actually in a quiz lesson", () => {
    const quizSrcs = new Set(quizSigns.map((sign) => sign.src));
    const orphans = Object.keys(SIGN_QUIZ_ENTRIES).filter((src) => !quizSrcs.has(src));
    expect(orphans).toEqual([]);
  });

  it("never lists the right answer, or the same wrong answer twice, among a sign's wrong answers", () => {
    const clashes = quizSigns.filter((sign) => {
      const decoys = sign.decoys ?? [];
      return decoys.includes(answerOf(sign)) || new Set(decoys).size !== decoys.length;
    });
    expect(clashes.map((sign) => sign.src)).toEqual([]);
  });

  it("builds four distinct options with the right answer on every difficulty", () => {
    for (const lesson of quizLessons) {
      const signs = (lesson.images ?? []).map((image) => ({ ...image, ...SIGN_QUIZ_ENTRIES[image.src] }));
      for (const difficulty of ["easy", "medium", "hard"] as const) {
        for (const question of buildQuestions(signs, difficulty)) {
          expect(new Set(question.options).size).toBe(question.options.length);
          expect(question.options[question.correctIndex]).toBe(answerOf(question.image));
          const distinctAnswers = new Set(signs.map(answerOf)).size;
          expect(question.options.length).toBe(difficulty === "easy" ? Math.min(4, distinctAnswers) : 4);
        }
      }
    }
  });

  it("never asks for the same answer twice in one quiz, but still covers every answer", () => {
    for (const lesson of quizLessons) {
      const signs = (lesson.images ?? []).map((image) => ({ ...image, ...SIGN_QUIZ_ENTRIES[image.src] }));
      const asked = buildQuestions(signs, "medium").map((question) => answerOf(question.image));
      expect(new Set(asked).size).toBe(asked.length);
      expect(new Set(asked)).toEqual(new Set(signs.map(answerOf)));
    }
  });

  it("uses only hand-written wrong answers on hard", () => {
    for (const lesson of quizLessons) {
      const signs = (lesson.images ?? []).map((image) => ({ ...image, ...SIGN_QUIZ_ENTRIES[image.src] }));
      for (const question of buildQuestions(signs, "hard")) {
        const wrong = question.options.filter((_, index) => index !== question.correctIndex);
        for (const option of wrong) expect(question.image.decoys).toContain(option);
      }
    }
  });

  it(`builds the final test as ${SIGN_FINAL_TEST.questionCount} distinct questions drawn from every lesson`, () => {
    const pool = [...new Map(quizSigns.map((sign) => [sign.src, sign])).values()];
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const questions = buildQuestions(pool, difficulty, SIGN_FINAL_TEST.questionCount);
      const asked = questions.map((question) => answerOf(question.image));
      expect(questions).toHaveLength(SIGN_FINAL_TEST.questionCount);
      expect(new Set(asked).size).toBe(asked.length);
      for (const question of questions) expect(new Set(question.options).size).toBe(4);
    }
  });
});
