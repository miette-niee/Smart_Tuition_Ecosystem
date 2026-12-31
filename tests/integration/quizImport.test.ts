import { beforeEach, describe, expect, it, vi } from "vitest";
import { sessionUser } from "../helpers/prismaMock";

vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { auth } = await import("@/middleware/auth/auth");
const { importQuizQuestions } = await import("@/services/actions/quizImport");

function csvFile(contents: string, name = "questions.csv"): File {
  return new File([contents], name, { type: "text/csv" });
}

function form(file: File): FormData {
  const data = new FormData();
  data.append("file", file);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("importQuizQuestions", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
  });

  it("rejects a non-tutor/admin viewer", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    const result = await importQuizQuestions(form(csvFile("Q?,\nAns,A\n")));
    expect(result.ok).toBe(false);
  });

  it("rejects when no file is provided", async () => {
    const result = await importQuizQuestions(new FormData());
    expect(result).toEqual({ ok: false, error: "Choose a file first." });
  });

  it("rejects an unsupported file extension", async () => {
    const result = await importQuizQuestions(form(new File(["hi"], "notes.txt", { type: "text/plain" })));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Excel");
  });

  it("rejects a file over the size cap", async () => {
    const big = "a".repeat(2 * 1024 * 1024 + 1);
    const result = await importQuizQuestions(form(csvFile(big)));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("2MB");
  });

  it("parses a well-formed CSV into questions", async () => {
    const csv = ["2+2?,", "3,", "4,", "Answer,A3"].join("\n") + "\n";
    const result = await importQuizQuestions(form(csvFile(csv)));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.questions).toEqual([
        { type: "SINGLE", prompt: "2+2?", options: ["3", "4"], correctIndex: 1 },
      ]);
    }
  });

  it("rejects the whole file (no questions returned) when any question is malformed", async () => {
    const csv = ["Good question?,", "Ans,fine", ",", "Bad question,", "no marker row,"].join("\n") + "\n";
    const result = await importQuizQuestions(form(csvFile(csv)));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.rowErrors).toBeDefined();
      expect(result.rowErrors!.length).toBeGreaterThan(0);
    }
  });

  it("rejects an empty-of-questions file", async () => {
    const result = await importQuizQuestions(form(csvFile(",\n,\n")));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("No questions found");
  });
});
