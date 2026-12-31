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
