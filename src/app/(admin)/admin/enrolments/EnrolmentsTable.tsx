"use client";

import Link from "next/link";
import { Calendar, Clock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { ActionButton } from "@/components/feature/ActionForm";
import { adminSetEnrolment } from "@/services/actions/admin";
import { DAY_NAMES, formatDate, formatTimeRange, humanise } from "@/lib/format";
import type { PageMeta } from "@/services/queries/table";
import type { EnrolmentRow } from "@/services/queries/admin";

export function EnrolmentsTable({
  rows,
  meta,
}: {
  rows: EnrolmentRow[];
  meta: PageMeta;
}) {
  const columns: DataColumn<EnrolmentRow>[] = [
    {
      key: "student",
      header: "Student",
      sortKey: "student",
      locked: true,
      render: (row) => (
        <Link
          href={`/admin/students/${row.studentId}`}
          className="block truncate font-medium text-primary hover:underline"
        >
          {row.student.user.name}
        </Link>
      ),
    },
    {
      key: "when",
      header: "Time",
      render: (row) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-secondary">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {DAY_NAMES[row.courseOffering.dayOfWeek]}{" "}
          {formatTimeRange(
            row.courseOffering.startTime,
            row.courseOffering.endTime,
          )}
        </span>
      ),
    },
    {
      key: "tutor",
      header: "Tutor",
      render: (row) => (
        <span className="text-secondary">
          {row.courseOffering.tutor.user.name}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      hint: "Active means the student is on the roster and counts against the class capacity. Dropped keeps the history but frees the seat.",
      render: (row) => (
        <Badge tone={row.status === "ACTIVE" ? "success" : "neutral"}>
          {humanise(row.status)}
        </Badge>
      ),
    },
    {
      key: "enrolledAt",
      header: "Enrolled",
      sortKey: "enrolledAt",
      render: (row) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {formatDate(row.enrolledAt)}
        </span>
      ),
    },
    {
      key: "room",
      header: "Room",
      defaultHidden: true,
      render: (row) => (
        <span className="text-secondary">{row.courseOffering.room?.name ?? "—"}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      hideLabelOnMobile: true,
      render: (row) =>
        row.status === "ACTIVE" ? (
          <div className="flex justify-end">
            <ActionButton
              action={adminSetEnrolment}
              fields={{
                studentId: row.studentId,
                courseOfferingId: row.courseOfferingId,
                action: "DROP",
              }}
              label="Remove"
              icon="delete"
              variant="danger"
              confirm={`Remove ${row.student.user.name} from ${row.courseOffering.subject.name}?`}
            />
          </div>
        ) : null,
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      meta={meta}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/students/${row.studentId}`}
      rowLabel={(row) => `Open ${row.student.user.name}`}
      searchPlaceholder="Search student…"
      caption="Enrolled students"
      filters={[
        {
          key: "status",
          label: "Status",
          allLabel: "All Statuses",
          options: [
            { value: "ACTIVE", label: "Active" },
            { value: "DROPPED", label: "Dropped" },
          ],
        },
      ]}
    />
  );
}
