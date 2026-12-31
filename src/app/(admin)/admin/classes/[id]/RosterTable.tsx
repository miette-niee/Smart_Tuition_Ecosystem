"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { ProgressBar, percentTone, scoreTone } from "@/components/ui/Chart";
import type { PageMeta } from "@/services/queries/table";
import type { RosterRow } from "@/services/queries/classes";

function participationLabel(rate: number | null) {
  if (rate === null) return { text: "No data", tone: "neutral" as const };
  if (rate >= 60) return { text: "Very engaged", tone: "success" as const };
  if (rate >= 30) return { text: "Engaged", tone: "success" as const };
  if (rate > 0) return { text: "Occasional", tone: "warning" as const };
  return { text: "Quiet", tone: "error" as const };
}

export function RosterTable({
  rows,
  meta,
}: {
  rows: RosterRow[];
  meta: PageMeta;
}) {
  const columns: DataColumn<RosterRow>[] = [
    {
      key: "name",
      header: "Student",
      sortKey: "name",
      locked: true,
      render: (row) => (
        <Link
          href={`/admin/students/${row.studentId}?from=classes`}
          className="block min-w-0 truncate font-medium text-primary hover:underline"
        >
          {row.name}
        </Link>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      hint: "Share of this class's marked sessions where the student was present or late. Excused absences are left out, so an approved MC does not count against them.",
      className: "w-52",
      render: (row) => (
        <ProgressBar
          label=""
          percent={row.attendanceRate}
          tone={percentTone(row.attendanceRate)}
          detail={`${row.sessionsMarked} session${row.sessionsMarked === 1 ? "" : "s"} marked`}
        />
      ),
    },
    {
      key: "homework",
      header: "Homework",
      hint: "Assignments submitted out of those set for this class. Anything still open counts as not submitted.",
      className: "w-52",
      render: (row) => (
        <ProgressBar
          label=""
          percent={row.homeworkRate}
          tone={percentTone(row.homeworkRate)}
          detail={`${row.homeworkDone} of ${row.homeworkTotal} submitted`}
        />
      ),
    },
    {
      key: "participation",
      header: "Participation",
      hint: "How often the tutor noted the student asking or answering. Engaged is 30% of classes or more, Occasional is anything above zero, Quiet is none recorded.",
      render: (row) => {
        const label = participationLabel(row.participationRate);
        return (
          <div className="flex flex-col items-end gap-1 md:items-start">
            <Badge tone={label.tone}>{label.text}</Badge>
            <span className="text-xs text-secondary">
              {row.participationRate === null
                ? "Not recorded yet"
                : `Asked or answered in ${row.participationRate}% of classes`}
            </span>
          </div>
        );
      },
    },
    {
      key: "quiz",
      header: "Quiz Average",
      hint: "Mean score across every quiz this student has attempted in this class. Green is 75 or above, amber 50 to 74, red below 50.",
      render: (row) =>
        row.quizAverage === null ? (
          <span className="text-secondary">—</span>
        ) : (
          <Badge tone={scoreTone(row.quizAverage)}>
            {row.quizAverage} ({row.quizAttempts} attempt
            {row.quizAttempts === 1 ? "" : "s"})
          </Badge>
        ),
    },
    {
      key: "email",
      header: "Email",
      defaultHidden: true,
      render: (row) => <span className="text-secondary">{row.email}</span>,
    },
    {
      key: "school",
      header: "School",
      defaultHidden: true,
      render: (row) => (
        <span className="text-secondary">{row.school ?? "—"}</span>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      meta={meta}
      rowKey={(row) => row.enrolmentId}
      rowHref={(row) => `/admin/students/${row.studentId}?from=classes`}
      rowLabel={(row) => `Open ${row.name}`}
      searchPlaceholder="Search students…"
      caption="Students enrolled in this class"
    />
  );
}
