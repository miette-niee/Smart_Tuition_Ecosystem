import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getQuizExportRows, getTutorId } from "@/services/queries/tutor";
import { formatDate, formatDateTime } from "@/lib/format";

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "quiz";
}

function neutraliseFormula<T>(value: T): T | string {
  return typeof value === "string" && /^\s*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ quizId: string }> },
) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { quizId } = await params;

  const data = await getQuizExportRows(quizId, tutorId);
  if (!data) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });

  const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "xlsx";

  const headers = [
    "Name",
    "Submitted",
    "Submitted At",
    "Score",
    "Max Score",
    ...data.questionPrompts.map((prompt, index) => `Q${index + 1}: ${prompt}`),
  ];
  const rows = data.rows.map((row) => [
    row.name,
    row.submitted ? "Yes" : "No",
    row.submittedAt ? formatDateTime(row.submittedAt) : "",
    row.score ?? "",
    row.maxScore ?? "",
    ...row.answers,
  ].map(neutraliseFormula));

  const filenameBase = `${slugify(data.title)}-results-${formatDate(new Date()).replace(/\//g, "-")}`;

  if (format === "csv") {
    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => escapeCsvCell(String(cell))).join(","))
      .join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filenameBase}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Results");
  const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filenameBase}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
