import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { readSpreadsheetRows } from "@/services/quizImportFile";

function xlsx(rows: unknown[][]): ArrayBuffer {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  return XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

function csv(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

describe("readSpreadsheetRows", () => {
  it("reads the first two columns of a workbook as trimmed text", async () => {
    const rows = await readSpreadsheetRows(xlsx([[" 2+2? ", null, "ignored"], [3], ["Answer", "A2"]]), "quiz.xlsx");
    expect(rows).toEqual([["2+2?", ""], ["3", ""], ["Answer", "A2"]]);
  });

  it("keeps blank rows so reported row numbers match the file", async () => {
    const rows = await readSpreadsheetRows(xlsx([[], ["Q?"], [], ["Ans", "A"]]), "quiz.xlsx");
    expect(rows).toEqual([["", ""], ["Q?", ""], ["", ""], ["Ans", "A"]]);
  });

  it("keeps CSV text exactly as typed, including accents and leading zeros", async () => {
    const rows = await readSpreadsheetRows(csv("\ufeffRésumé — maju?,\n007,\n1/2,\n=1+1,A1\n"), "QUIZ.CSV");
    expect(rows).toEqual([["Résumé — maju?", ""], ["007", ""], ["1/2", ""], ["=1+1", "A1"]]);
  });

  it("returns nothing for an empty workbook", async () => {
    expect(await readSpreadsheetRows(xlsx([]), "quiz.xlsx")).toEqual([]);
  });
});