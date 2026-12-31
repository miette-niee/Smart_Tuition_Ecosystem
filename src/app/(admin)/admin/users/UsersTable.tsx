"use client";

import Link from "next/link";
import { Calendar } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { ActionButton } from "@/components/feature/ActionForm";
import { setUserStatus } from "@/services/actions/admin";
import { formatDate, humanise, relativeDateLabel, userStatusTone } from "@/lib/format";
import type { PageMeta } from "@/services/queries/table";
import type { UserRow } from "@/services/queries/admin";

export function UsersTable({
  rows,
  meta,
  currentUserId,
}: {
  rows: UserRow[];
  meta: PageMeta;
  currentUserId: string;
}) {
  const columns: DataColumn<UserRow>[] = [
    {
      key: "name",
      header: "Name",
      sortKey: "name",
      locked: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-primary">
            <Link href={`/admin/users/${row.id}`} className="hover:underline">
              {row.name}
            </Link>
            {row.id === currentUserId && (
              <span className="ml-2 text-xs font-normal text-secondary">(you)</span>
            )}
          </p>
          <p className="truncate text-xs text-secondary">{row.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => <span className="text-secondary">{humanise(row.role)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={userStatusTone[row.status]}>{humanise(row.status)}</Badge>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      defaultHidden: true,
      render: (row) => (
        <span className="text-secondary">{row.phone ?? "—"}</span>
      ),
    },
    {
      key: "lastLogin",
      header: "Last Sign-In",
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-secondary">
          {row.lastLoginAt && <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />}
          {row.lastLoginAt ? relativeDateLabel(row.lastLoginAt) : "Never"}
        </span>
      ),
    },
    {
      key: "joined",
      header: "Joined",
      sortKey: "createdAt",
      render: (row) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {formatDate(row.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      hideLabelOnMobile: true,
      render: (row) => {
        if (row.id === currentUserId) return null;
        return (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {row.status !== "ACTIVE" && (
              <ActionButton
                action={setUserStatus}
                fields={{ userId: row.id, status: "ACTIVE" }}
                label={row.status === "PENDING" ? "Approve" : "Reactivate"}
                icon={row.status === "PENDING" ? "approveUser" : "reactivate"}
                variant="success"
              />
            )}
            {row.status !== "SUSPENDED" && (
              <ActionButton
                action={setUserStatus}
                fields={{ userId: row.id, status: "SUSPENDED" }}
                label="Suspend"
                icon="suspend"
                variant="danger"
                confirm={`Suspend ${row.name}? They will not be able to sign in.`}
              />
            )}
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      meta={meta}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/users/${row.id}`}
      rowLabel={(row) => `Open ${row.name}`}
      searchPlaceholder="Search name, email or phone…"
      caption="All user accounts"
      filters={[
        {
          key: "role",
          label: "Role",
          allLabel: "All Roles",
          options: [
            { value: "STUDENT", label: "Students" },
            { value: "PARENT", label: "Parents" },
            { value: "TUTOR", label: "Tutors" },
            { value: "DRIVER", label: "Drivers" },
            { value: "ADMIN", label: "Staff" },
            { value: "SYSTEM_ADMIN", label: "System Admins" },
          ],
        },
        {
          key: "status",
          label: "Status",
          allLabel: "All Statuses",
          options: [
            { value: "PENDING", label: "Pending" },
            { value: "ACTIVE", label: "Active" },
            { value: "SUSPENDED", label: "Suspended" },
          ],
        },
      ]}
    />
  );
}
