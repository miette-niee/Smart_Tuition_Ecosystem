export type QuizQuestionType = "SINGLE" | "MULTISELECT" | "TEXT" | "TEXTAREA" | "NUMBER";

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  imageUrl?: string;
  options?: string[];
  correctIndex?: number;
  correctIndices?: number[];
  correctAnswer?: string;
  correctValue?: number;
  minLength?: number;
  maxLength?: number;
  required?: boolean;
}

export type QuizAnswer = number | number[] | string;

export type UnansweredQuestion = Pick<QuizQuestion, "id" | "type" | "prompt" | "imageUrl" | "options">;

export interface CheckedAnswer {
  selected: number[];
  correctIndices: number[];
}

export function withoutAnswers({ id, type, prompt, imageUrl, options }: QuizQuestion): UnansweredQuestion {
  return { id, type, prompt, imageUrl, options };
}

export function parseQuizAnswer(question: QuizQuestion, values: string[]): QuizAnswer | null {
  const filled = values.map((value) => value.trim()).filter(Boolean);
  if (filled.length === 0) return null;
  if (question.type === "TEXT" || question.type === "TEXTAREA") return filled[0];

  const numbers = filled.map(Number);
  if (question.type === "NUMBER") return Number.isFinite(numbers[0]) ? numbers[0] : null;

  const optionCount = question.options?.length ?? 0;
  if (numbers.some((index) => !Number.isInteger(index) || index < 0 || index >= optionCount)) return null;
  return question.type === "MULTISELECT" ? [...new Set(numbers)].sort((a, b) => a - b) : numbers[0];
}

export function isCorrectAnswer(question: QuizQuestion, answer: QuizAnswer): boolean {
  switch (question.type) {
    case "SINGLE":
      return answer === question.correctIndex;
    case "MULTISELECT": {
      const correct = [...(question.correctIndices ?? [])].sort((a, b) => a - b);
      return Array.isArray(answer) && answer.length === correct.length && answer.every((v, i) => v === correct[i]);
    }
    case "NUMBER":
      return answer === question.correctValue;
    case "TEXT":
      return (
        isAutoGradable(question) &&
        String(answer).trim().toLowerCase() === question.correctAnswer!.trim().toLowerCase()
      );
    case "TEXTAREA":
      return false;
  }
}

export function checkedAnswer(question: QuizQuestion, answer: QuizAnswer): CheckedAnswer {
  return {
    selected: [answer].flat().filter((value) => typeof value === "number"),
    correctIndices:
      question.type === "MULTISELECT"
        ? (question.correctIndices ?? [])
        : question.correctIndex !== undefined
          ? [question.correctIndex]
          : [],
  };
}

export function isRequired(question: QuizQuestion): boolean {
  return question.required !== false;
}

export const QUESTION_TYPE_OPTIONS: { value: QuizQuestionType; label: string }[] = [
  { value: "SINGLE", label: "Single choice" },
  { value: "MULTISELECT", label: "Multiple select" },
  { value: "TEXT", label: "Short text" },
  { value: "TEXTAREA", label: "Long text" },
  { value: "NUMBER", label: "Number" },
];

export function seededShuffle<T>(items: T[], seed: string): T[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  let state = hash === 0 ? 1 : Math.abs(hash);
  const next = () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function isAutoGradable(question: QuizQuestion): boolean {
  switch (question.type) {
    case "SINGLE":
    case "MULTISELECT":
    case "NUMBER":
      return true;
    case "TEXT":
      return Boolean(question.correctAnswer?.trim());
    case "TEXTAREA":
      return false;
  }
}
