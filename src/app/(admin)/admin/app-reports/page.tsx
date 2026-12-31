import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listAppReports } from "@/services/queries/reports";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { REPORT_CATEGORIES } from "@/models/validation/schemas";
import { ROLE_LABEL } from "@/components/layout/nav";
import { formatDateTime } from "@/lib/format";

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  REPORT_CATEGORIES.map((category) => [category.value, category.label]),
);

export default async function AdminAppReportsPage() {
  await requireRole(Role.SYSTEM_ADMIN);
  const reports = await listAppReports();

  return (
    <>
      <PageHeader
        title="App Reports"
        description="Problems people ran into using the app itself — submitted from the flag icon in the top bar."
      />

      <Card>
        <CardBody>
          {reports.length === 0 ? (
            <EmptyState title="Nothing Reported Yet" description="Reports submitted from any role land here." />
          ) : (
            <Table
              rowKey={(report) => report.id}
              columns={[
                {
                  key: "from",
                  header: "From",
                  render: (report) => (
                    <div>
                      <p className="font-medium text-primary">{report.userName}</p>
                      <p className="text-xs text-secondary">{ROLE_LABEL[report.role]}</p>
                    </div>
                  ),
                },
                {
                  key: "category",
                  header: "Category",
                  render: (report) => (
                    <Badge tone="neutral">{CATEGORY_LABEL[report.category] ?? report.category}</Badge>
                  ),
                },
                {
                  key: "description",
                  header: "Description",
                  render: (report) => (
                    <div className="flex flex-col gap-1">
                      <p className="max-w-sm">{report.description}</p>
                      {report.attachmentUrl && (
                        <a
                          href={report.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-secondary underline hover:text-primary"
                        >
                          View screenshot
                        </a>
                      )}
                    </div>
                  ),
                },
                {
                  key: "createdAt",
                  header: "Submitted",
                  render: (report) => formatDateTime(report.createdAt),
                },
              ]}
              rows={reports}
            />
          )}
        </CardBody>
      </Card>
    </>
  );
}
