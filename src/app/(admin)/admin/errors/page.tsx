import { Role, type ErrorLog } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listErrorLogs } from "@/services/queries/errorLog";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, type Column } from "@/components/ui/Table";
import { ROLE_LABEL } from "@/components/layout/nav";
import { formatDateTime } from "@/lib/format";
import { InlineAskAi } from "@/components/feature/InlineAskAi";
import { ErrorLogDetail } from "./ErrorLogDetail";

export default async function ErrorLogPage() {
  await requireRole(Role.SYSTEM_ADMIN);
  const errors = await listErrorLogs();

  const columns: Column<ErrorLog>[] = [
    {
      key: "createdAt",
      header: "When",
      render: (row) => (
        <span className="whitespace-nowrap">{formatDateTime(row.createdAt)}</span>
      ),
    },
    {
      key: "source",
      header: "Source",
      render: (row) => (
        <Badge tone={row.source === "request" ? "error" : "warning"}>
          {row.source === "request" ? "Uncaught" : "Handled"}
        </Badge>
      ),
    },
    {
      key: "message",
      header: "Message",
      render: (row) => <span className="line-clamp-2 break-words">{row.message}</span>,
    },
    {
      key: "user",
      header: "User",
      render: (row) =>
        row.userEmail ? (
          <div className="min-w-0">
            <p className="truncate">{row.userEmail}</p>
            {row.userRole && <p className="text-xs text-secondary">{ROLE_LABEL[row.userRole]}</p>}
          </div>
        ) : (
          <span className="text-secondary">—</span>
        ),
    },
    {
      key: "detail",
      header: "",
      hideLabelOnMobile: true,
      render: (row) => (
        <ErrorLogDetail
          message={row.message}
          stack={row.stack}
          path={row.path}
          createdAt={row.createdAt.toISOString()}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Error Log"
        description="The most recent server errors, whether handled or not — newest first."
      />

      <Card>
        <CardHeader
          title="Ask AI"
          description="Ask about recent errors instead of scanning the table yourself."
        />
        <CardBody>
          <InlineAskAi
            placeholder="e.g. What's the most common error in the last 24 hours?"
            contextHint="The System Admin is on the Error Log page and is asking about entries in the error_log table."
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <Table
            columns={columns}
            rows={errors}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                title="No Errors Logged"
                description="Nothing has gone wrong on the server recently — this fills in the moment something does."
              />
            }
          />
        </CardBody>
      </Card>
    </>
  );
}
