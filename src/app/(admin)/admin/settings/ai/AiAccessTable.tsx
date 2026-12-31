"use client";

import { Badge } from "@/components/ui/Badge";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { ActionButton } from "@/components/feature/ActionForm";
import { setAiAccess } from "@/services/actions/admin";
import { humanise, userStatusTone } from "@/lib/format";
import type { PageMeta } from "@/services/queries/table";
import type { AiAccessUserRow } from "@/services/queries/admin";

export function AiAccessTable({
  rows,
  meta,
  currentUserId,
}: {
  rows: AiAccessUserRow[];
  meta: PageMeta;
  currentUserId: string;
}) {
  const columns: DataColumn<AiAccessUserRow>[] = [
    {
      key: "name",
      header: "Name",
      sortKey: "name",
      locked: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-primary">
            {row.name}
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
      render: (row) => <Badge tone={userStatusTone[row.status]}>{humanise(row.status)}</Badge>,
    },
    {
      key: "aiAccess",
      header: "AI Access",
      render: (row) => {
        const blocked = row.aiAccessBlock !== null;
        return <Badge tone={blocked ? "error" : "success"}>{blocked ? "Blocked" : "Enabled"}</Badge>;
      },
    },
    {
      key: "actions",
      header: "",
      hideLabelOnMobile: true,
      render: (row) => {
        if (row.id === currentUserId) return null;
        const blocked = row.aiAccessBlock !== null;
        return (
          <div className="flex justify-end">
            <ActionButton
              action={setAiAccess}
              fields={{ userId: row.id, blocked: blocked ? "false" : "true" }}
              label={blocked ? "Unblock" : "Block"}
              icon={blocked ? "reactivate" : "suspend"}
              variant={blocked ? "success" : "danger"}
              confirm={
                blocked
                  ? undefined
                  : `Block AI access for ${row.name}? They will not be able to use any AI feature.`
              }
            />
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
      searchPlaceholder="Search name or email…"
      caption="Everyone with an AI agent"
      filters={[
        {
          key: "role",
          label: "Role",
          allLabel: "All Roles",
          options: [
            { value: "STUDENT", label: "Students" },
            { value: "TUTOR", label: "Tutors" },
            { value: "ADMIN", label: "Staff" },
            { value: "SYSTEM_ADMIN", label: "System Admins" },
          ],
        },
        {
          key: "status",
          label: "Status",
          allLabel: "All Statuses",
          options: [
            { value: "ACTIVE", label: "Active" },
            { value: "SUSPENDED", label: "Suspended" },
          ],
        },
      ]}
    />
  );
}
