"use server";

import { Role } from "@prisma/client";
import { AuthorizationError, requireRoleForAction } from "@/middleware/auth/guards";
import { checkQuizImportUpload } from "@/lib/uploads";
import { readSpreadsheetRows } from "@/services/quizImportFile";
import { parseQuizImportRows, type ImportedQuestion } from "@/services/quizImport";

export type QuizImportResult =
  | { ok: true; questions: ImportedQuestion[] }
  | { ok: false; error: string; rowErrors?: string[] };

export async function importQuizQuestions(formData: FormData): Promise<QuizImportResult> {
  try {
    await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    throw error;
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a file first." };
  }

  const uploadError = await checkQuizImportUpload(file);
  if (uploadError) return { ok: false, error: uploadError };

  let rows: string[][];
  try {
    rows = await readSpreadsheetRows(await file.arrayBuffer(), file.name);
  } catch {
    return { ok: false, error: "Could not read that file — make sure it's a valid Excel or CSV file." };
  }

  const { questions, errors } = parseQuizImportRows(rows);
  if (errors.length > 0) {
    return {
      ok: false,
      error: `${errors.length} problem${errors.length === 1 ? "" : "s"} found in the file — fix these and re-upload.`,
      rowErrors: errors.map((e) => e.message),
    };
  }
  if (questions.length === 0) {
    return { ok: false, error: "No questions found in that file." };
  }
  return { ok: true, questions };
}
