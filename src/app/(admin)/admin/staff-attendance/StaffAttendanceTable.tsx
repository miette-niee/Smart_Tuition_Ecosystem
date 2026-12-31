"use client";

import Link from "next/link";
import { Calendar, Clock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { formatDate, formatTime12h, humanise } from "@/lib/format";
import type { PageMeta } from "@/services/queries/table";
import type { StaffAttendanceRow } from "@/services/queries/staffAttendance";

function hoursWorked(row: StaffAttendanceRow): string {
  if (!row.clockInAt || !row.clockOutAt) return "—";
  const hours = (row.clockOutAt.getTime() - row.clockInAt.getTime()) / 3_600_000;
  return hours.toFixed(1);
}

export function StaffAttendanceTable({
  rows,
  meta,
}: {
  rows: StaffAttendanceRow[];
  meta: PageMeta;
}) {
  const columns: DataColumn<StaffAttendanceRow>[] = [
    {
      key: "name",
      header: "Name",
      sortKey: "name",
      locked: true,
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/admin/users/${row.userId}`}
            className="block truncate font-medium text-primary hover:underline"
          >
            {row.name}
          </Link>
          <p className="text-xs text-secondary">{humanise(row.role)}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      sortKey: "date",
      render: (row) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {formatDate(row.date)}
        </span>
      ),
    },
    {
      key: "clockIn",
      header: "Clock In",
      render: (row) =>
        row.clockInAt ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {formatTime12h(row.clockInAt)}
          </span>
        ) : (
          <Badge tone="error">Missed</Badge>
        ),
    },
    {
      key: "clockOut",
      header: "Clock Out",
      render: (row) =>
        row.clockOutAt ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {formatTime12h(row.clockOutAt)}
          </span>
        ) : row.clockInAt ? (
          <Badge tone="warning">Still In</Badge>
        ) : (
          "—"
        ),
    },
    {
      key: "hours",
      header: "Hours",
      render: (row) => hoursWorked(row),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      meta={meta}
      rowKey={(row) => row.id}
      searchPlaceholder="Search name…"
      caption="Staff daily attendance"
      filters={[
        {
          key: "role",
          label: "Role",
          allLabel: "All Roles",
          options: [
            { value: "ADMIN", label: "Staff" },
            { value: "TUTOR", label: "Tutors" },
            { value: "DRIVER", label: "Drivers" },
          ],
        },
      ]}
    />
  );
}
