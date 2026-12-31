import { describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";

vi.mock("@/middleware/auth/guards", () => ({ requireRole: vi.fn(async () => ({ id: "tutor-user" })) }));
vi.mock("@/services/queries/tutor", () => ({
  getTutorId: vi.fn(async () => "tutor-1"),
  getQuizExportRows: vi.fn(async () => ({
    title: "Algebra",
    questionPrompts: ["First"],
    rows: [
      {
        name: "=cmd()",
        submitted: true,
        submittedAt: null,
        score: 4,
        maxScore: 5,
        answers: ['+HYPERLINK("http://x.test")'],
      },
      { name: "Ahmad", submitted: false, submittedAt: null, score: -1, maxScore: 5, answers: ["plain"] },
    ],
  })),
}));

const { GET } = await import("@/app/(tutor)/tutor/quizzes/[quizId]/export/route");

function download(format: string) {
  return GET(new Request(`http://localhost/export?format=${format}`), {
    params: Promise.resolve({ quizId: "quiz-1" }),
  });
}

describe("quiz results export", () => {
  it("writes student formulas to CSV as plain text", async () => {
    const response = await download("csv");
    const lines = (await response.text()).split("\r\n");

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(lines[1]).toBe(`'=cmd(),Yes,,4,5,"'+HYPERLINK(""http://x.test"")"`);
    expect(lines[2]).toBe("Ahmad,No,,-1,5,plain");
  });

  it("writes student formulas to XLSX as plain text and keeps scores numeric", async () => {
    const response = await download("xlsx");
    const sheet = XLSX.read(await response.arrayBuffer()).Sheets.Results;

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(sheet.A2.v).toBe("'=cmd()");
    expect(sheet.A2.f).toBeUndefined();
    expect(sheet.D3.v).toBe(-1);
  });
});
