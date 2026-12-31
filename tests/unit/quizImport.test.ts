import { describe, expect, it } from "vitest";
import { parseQuizImportRows } from "@/services/quizImport";

function row(a: string, b = ""): string[] {
  return [a, b];
}

describe("parseQuizImportRows — TEXT questions", () => {
  it("parses a typed-answer question with no option rows", () => {
    const result = parseQuizImportRows([row("Capital of France?"), row("Ans", "Paris")]);
    expect(result.errors).toEqual([]);
    expect(result.questions).toEqual([
      { type: "TEXT", prompt: "Capital of France?", options: [], correctAnswer: "Paris" },
    ]);
  });

  it("accepts every case variant of the answer marker", () => {
    for (const marker of ["Ans", "ans", "Answer", "answer", "ANSWER"]) {
      const result = parseQuizImportRows([row("Q?"), row(marker, "A")]);
      expect(result.errors, marker).toEqual([]);
      expect(result.questions[0]?.type, marker).toBe("TEXT");
    }
  });

  it("errors when the marker row has no answer in column B", () => {
    const result = parseQuizImportRows([row("Capital of France?"), row("Ans", "")]);
    expect(result.questions).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rowNumber).toBe(2);
  });
});

describe("parseQuizImportRows — single-select questions", () => {
  it("resolves a single correct-option reference", () => {
    const result = parseQuizImportRows([
      row("2+2?"),
      row("3"),
      row("4"),
      row("5"),
      row("Answer", "A3"),
    ]);
    expect(result.errors).toEqual([]);
    expect(result.questions).toEqual([
      { type: "SINGLE", prompt: "2+2?", options: ["3", "4", "5"], correctIndex: 1 },
    ]);
  });

  it("errors on a reference that doesn't match any option row", () => {
    const result = parseQuizImportRows([row("2+2?"), row("3"), row("4"), row("Answer", "A9")]);
    expect(result.questions).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("A9");
  });

  it("errors when fewer than 2 options are given", () => {
    const result = parseQuizImportRows([row("2+2?"), row("4"), row("Answer", "A2")]);
    expect(result.questions).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("at least 2 options");
  });
});

describe("parseQuizImportRows — multi-select questions", () => {
  it("resolves several comma-separated references", () => {
    const result = parseQuizImportRows([
      row("Which are primes?"),
      row("2"),
      row("3"),
      row("4"),
      row("5"),
      row("Ans", "A2, A3, A5"),
    ]);
    expect(result.errors).toEqual([]);
    expect(result.questions).toEqual([
      {
        type: "MULTI",
        prompt: "Which are primes?",
        options: ["2", "3", "4", "5"],
        correctIndices: [0, 1, 3],
      },
    ]);
  });

  it("dedupes and sorts references regardless of the order given", () => {
    const result = parseQuizImportRows([row("Q?"), row("A"), row("B"), row("C"), row("Ans", "A4, A2, A4")]);
    expect(result.questions[0]).toMatchObject({ type: "MULTI", correctIndices: [0, 2] });
  });

  it("collects every bad reference in one question rather than stopping at the first", () => {
    const result = parseQuizImportRows([row("Q?"), row("A"), row("B"), row("Ans", "A9, A10")]);
    expect(result.questions).toEqual([]);
    expect(result.errors).toHaveLength(2);
  });
});

describe("parseQuizImportRows — multiple questions", () => {
  it("parses several questions of different types, separated by one blank row", () => {
    const result = parseQuizImportRows([
      row("2+2?"),
      row("3"),
      row("4"),
      row("Answer", "A3"),
      row(""),
      row("Capital of France?"),
      row("Ans", "Paris"),
      row(""),
      row("Which are primes?"),
      row("2"),
      row("3"),
      row("4"),
      row("Ans", "A10, A11"),
    ]);
    expect(result.errors).toEqual([]);
    expect(result.questions.map((q) => q.type)).toEqual(["SINGLE", "TEXT", "MULTI"]);
    expect(result.questions.map((q) => q.prompt)).toEqual(["2+2?", "Capital of France?", "Which are primes?"]);
  });

  it("tolerates more than one blank row between questions", () => {
    const result = parseQuizImportRows([
      row("Q1?"),
      row("Ans", "A1"),
      row(""),
      row(""),
      row("Q2?"),
      row("Ans", "A2"),
    ]);
    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(2);
  });

  it("does not require a trailing blank row after the last question", () => {
    const result = parseQuizImportRows([row("Q1?"), row("Ans", "A1")]);
    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(1);
  });
});

describe("parseQuizImportRows — partial results alongside errors", () => {
  it("still returns the questions that parsed fine even when a later one is malformed", () => {
    const result = parseQuizImportRows([
      row("Good question?"),
      row("Ans", "fine"),
      row(""),
      row("Bad question — no answer row"),
      row("option only, never marked"),
    ]);
    expect(result.questions).toEqual([
      { type: "TEXT", prompt: "Good question?", options: [], correctAnswer: "fine" },
    ]);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("still finds errors in later questions after resyncing past a malformed one", () => {
    const result = parseQuizImportRows([
      row("Bad question"),
      row("no marker here"),
      row(""),
      row("Also bad"),
      row("Ans", ""),
    ]);
    expect(result.errors).toHaveLength(2);
  });
});

describe("parseQuizImportRows — empty input", () => {
  it("returns no questions and no errors for an empty sheet", () => {
    expect(parseQuizImportRows([])).toEqual({ questions: [], errors: [] });
  });

  it("skips purely blank leading rows", () => {
    const result = parseQuizImportRows([row(""), row(""), row("Q?"), row("Ans", "A")]);
    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(1);
  });
});
