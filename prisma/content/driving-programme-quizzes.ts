import type { AssessmentSeed } from "./it-programme-quizzes";

function numberQuestion(id: string, correct: number, distractors: number[]) {
  return {
    id,
    type: "SINGLE" as const,
    prompt: "What number do you see in the image?",
    imageUrl: `/blind-test/${id}.png`,
    options: [String(correct), ...distractors.map(String)],
    correctIndex: 0,
  };
}

function shapeQuestion(id: string, correct: string, distractors: string[]) {
  return {
    id,
    type: "SINGLE" as const,
    prompt: "What shape(s) do you see in the image?",
    imageUrl: `/blind-test/${id}.png`,
    options: [correct, ...distractors],
    correctIndex: 0,
  };
}

function plateQuestion(id: string, correct: string, distractors: string[]) {
  return {
    id,
    type: "SINGLE" as const,
    prompt: "What is the vehicle plate number shown in the image?",
    imageUrl: `/blind-test/${id}.png`,
    options: [correct, ...distractors],
    correctIndex: 0,
  };
}

function colourQuestion(id: string, correct: string, distractors: string[]) {
  return {
    id,
    type: "SINGLE" as const,
    prompt: "What colour do you see in the image?",
    imageUrl: `/blind-test/${id}.png`,
    options: [correct, ...distractors],
    correctIndex: 0,
  };
}

export const DRIVING_PROGRAMME_QUIZZES: AssessmentSeed[] = [
  {
    lessonTitle: "Colour Blind Test",
    title: "Colour Blind Test",
    instructions: "Pick what you see in each image. Questions and answer order are shuffled for every attempt.",
    randomizeOrder: true,
    questions: [
      numberQuestion("bt-1", 2, [3, 5, 7]),
      numberQuestion("bt-2", 10, [100, 11, 1]),
      numberQuestion("bt-3", 9, [8, 91, 19]),
      numberQuestion("bt-4", 3, [2, 5, 8]),
      numberQuestion("bt-5", 5, [6, 8, 7]),
      numberQuestion("bt-6", 56, [58, 65, 55]),
      numberQuestion("bt-7", 29, [28, 27, 92]),
      numberQuestion("bt-8", 45, [44, 54, 64]),
      numberQuestion("bt-9", 8, [6, 9, 3]),
      numberQuestion("bt-10", 25, [26, 52, 28]),
      numberQuestion("bt-11", 6, [8, 9, 5]),
      numberQuestion("bt-12", 12, [18, 13, 15]),
      numberQuestion("bt-13", 74, [71, 79, 17]),
      numberQuestion("bt-14", 8, [9, 6, 3]),
      shapeQuestion("bt-15", "Ship", ["Circle and Square", "Circle, Star and Square", "Triangle"]),
      shapeQuestion("bt-16", "Circle and Square", ["Ship", "Star and Triangle", "Square only"]),
      shapeQuestion("bt-17", "Circle, Star and Square", ["Ship", "Circle and Square", "Triangle and Star"]),
      plateQuestion("bt-18", "BJC 8690", ["BJG 8691", "BJC 8696", "BJC 6890"]),
      plateQuestion("bt-19", "OM1676", ["OM I676", "OM1766", "OM 1767"]),
      plateQuestion("bt-20", "WJC 8705", ["WJG 8706", "WJC 8709", "WJC 7805"]),
      plateQuestion("bt-21", "WHH 8960", ["WHN 8961", "WHH 8966", "WHH 9860"]),
      plateQuestion("bt-22", "WJH 718", ["WJN 719", "WJH 716", "WJH 178"]),
      colourQuestion("bt-23", "Red", ["Yellow", "Green", "Blue"]),
      colourQuestion("bt-24", "Yellow", ["Red", "Green", "Blue"]),
      colourQuestion("bt-25", "Green", ["Red", "Yellow", "Blue"]),
      colourQuestion("bt-26", "Blue", ["Red", "Yellow", "Green"]),
    ],
  },
];
