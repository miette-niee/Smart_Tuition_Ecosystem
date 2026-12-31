export type ImportedQuestionType = "TEXT" | "SINGLE" | "MULTI";

export interface ImportedQuestion {
  type: ImportedQuestionType;
  prompt: string;
  options: string[];
  correctAnswer?: string;
  correctIndex?: number;
  correctIndices?: number[];
}

export interface QuizImportRowError {
  rowNumber: number;
  message: string;
}

export interface QuizImportParseResult {
  questions: ImportedQuestion[];
  errors: QuizImportRowError[];
}

const ANSWER_MARKERS = new Set(["ans", "answer"]);

function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  return String(cell).trim();
}

function isAnswerMarkerCell(cell: unknown): boolean {
  return ANSWER_MARKERS.has(cellText(cell).toLowerCase());
}

function parseOptionRowRef(ref: string): number | null {
  const match = ref.trim().toUpperCase().match(/^A(\d+)$/);
  return match ? Number(match[1]) : null;
}

export function parseQuizImportRows(rows: unknown[][]): QuizImportParseResult {
  const questions: ImportedQuestion[] = [];
  const errors: QuizImportRowError[] = [];

  let i = 0;
  while (i < rows.length) {
    const prompt = cellText(rows[i]?.[0]);
    if (!prompt) {
      i++;
      continue;
    }
    const questionStartRow = i + 1;
    i++;

    const optionRows: { rowNumber: number; text: string }[] = [];
    let markerRow: number | null = null;
    while (i < rows.length) {
      const cellA = rows[i]?.[0];
      if (isAnswerMarkerCell(cellA)) {
        markerRow = i;
        break;
      }
      const text = cellText(cellA);
      if (!text) break;
      optionRows.push({ rowNumber: i + 1, text });
      i++;
    }

    if (markerRow === null) {
      errors.push({
        rowNumber: questionStartRow,
        message: `Question at row ${questionStartRow} ("${prompt}") has no "Answer" row — every question needs one.`,
      });
      while (i < rows.length && cellText(rows[i]?.[0])) i++;
      continue;
    }

    const markerSheetRow = markerRow + 1;
    const answerText = cellText(rows[markerRow]?.[1]);
    i = markerRow + 1;

    if (optionRows.length === 0) {
      if (!answerText) {
        errors.push({ rowNumber: markerSheetRow, message: `Row ${markerSheetRow}: the "Answer" row needs the correct text in column B.` });
      } else {
        questions.push({ type: "TEXT", prompt, options: [], correctAnswer: answerText });
      }
    } else if (optionRows.length < 2) {
      errors.push({ rowNumber: questionStartRow, message: `Question at row ${questionStartRow} needs at least 2 options.` });
    } else if (!answerText) {
      errors.push({ rowNumber: markerSheetRow, message: `Row ${markerSheetRow}: the "Answer" row needs a reference (e.g. "A4") in column B.` });
    } else {
      const refs = answerText.split(",").map((s) => s.trim()).filter(Boolean);
      const indices: number[] = [];
      let hadBadRef = false;
      for (const ref of refs) {
        const rowRef = parseOptionRowRef(ref);
        const matchIndex = rowRef === null ? -1 : optionRows.findIndex((o) => o.rowNumber === rowRef);
        if (matchIndex === -1) {
          errors.push({
            rowNumber: markerSheetRow,
            message: `Row ${markerSheetRow}: "${ref}" in column B doesn't match any option row for this question.`,
          });
          hadBadRef = true;
        } else {
          indices.push(matchIndex);
        }
      }
      if (!hadBadRef) {
        const options = optionRows.map((o) => o.text);
        const unique = [...new Set(indices)].sort((a, b) => a - b);
        questions.push(
          unique.length === 1
            ? { type: "SINGLE", prompt, options, correctIndex: unique[0] }
            : { type: "MULTI", prompt, options, correctIndices: unique },
        );
      }
    }

    if (i < rows.length && !cellText(rows[i]?.[0])) i++;
  }

  return { questions, errors };
}
