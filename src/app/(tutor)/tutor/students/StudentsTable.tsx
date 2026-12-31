"use client";

import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { ProgressBar, percentTone, scoreTone } from "@/components/ui/Chart";
import type { PageMeta } from "@/services/queries/table";
import type { TutorStudentRow } from "@/services/queries/tutor";

export function StudentsTable({
  rows,
  meta,
  gradeOptions,
}: {
  rows: TutorStudentRow[];
  meta: PageMeta;
  gradeOptions: { value: string; label: string }[];
}) {
  const columns: DataColumn<TutorStudentRow>[] = [
    {
      key: "name",
      header: "Student",
      sortKey: "name",
      locked: true,
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/tutor/students/${row.studentId}`}
            className="block truncate font-medium text-primary hover:underline"
          >
            {row.name}
          </Link>
          <p className="flex items-center gap-1.5 truncate text-xs text-secondary">
            <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            {row.gradeLevel}
            {row.school ? ` · ${row.school}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "subjects",
      header: "Subject",
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1 md:justify-start">
          {row.subjects.map((subject) => (
            <Badge key={subject}>{subject}</Badge>
          ))}
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      className: "w-52",
      render: (row) => (
        <ProgressBar
          label=""
          percent={row.attendanceRate}
          tone={percentTone(row.attendanceRate)}
          detail={`${row.markedSessions} session${row.markedSessions === 1 ? "" : "s"} marked`}
        />
      ),
    },
    {
      key: "tests",
      header: "Test Average",
      className: "w-52",
      render: (row) => (
        <ProgressBar
          label=""
          percent={row.testAverage}
          tone={scoreTone(row.testAverage)}
          detail={`${row.testCount} test${row.testCount === 1 ? "" : "s"} recorded`}
        />
      ),
    },
    {
      key: "quizzes",
      header: "Quizzes",
      render: (row) =>
        row.quizAttempts === 0 ? (
          <span className="text-secondary">None yet</span>
        ) : (
          <Badge tone={scoreTone(row.quizAverage)}>
            {row.quizAverage === null ? "—" : `${row.quizAverage}%`} ·{" "}
            {row.quizAttempts} attempt{row.quizAttempts === 1 ? "" : "s"}
          </Badge>
        ),
    },
    {
      key: "email",
      header: "Email",
      defaultHidden: true,
      render: (row) => <span className="text-secondary">{row.email}</span>,
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      meta={meta}
      rowKey={(row) => row.studentId}
      rowHref={(row) => `/tutor/students/${row.studentId}`}
      rowLabel={(row) => `Open ${row.name}`}
      searchPlaceholder="Search students…"
      caption="Students you teach"
      filters={[{ key: "grade", label: "Standard", allLabel: "All Standards", options: gradeOptions }]}
    />
  );
}
