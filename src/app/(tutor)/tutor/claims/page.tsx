import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getClaimsForUser } from "@/services/queries/claims";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { ClaimForm } from "@/components/feature/ClaimForm";
import { CLAIM_CATEGORY_LABEL } from "@/services/claims";
import { formatDate, formatMoney } from "@/lib/format";

const STATUS_TONE = { PENDING: "warning", APPROVED: "success", REJECTED: "error" } as const;
const STATUS_LABEL = { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" } as const;

export default async function TutorClaimsPage() {
  const user = await requireRole(Role.TUTOR);
  const claims = await getClaimsForUser(user.id);

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Application", href: "/tutor/application" }, { label: "Claim" }]} />
        }
        title="Claims"
        description="Petrol, transport, teaching materials — expenses the center reimburses. Approved claims are added to your next payslip."
      />

      <Card>
        <CardHeader title="New Claim" />
        <CardBody>
          <ClaimForm />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Your Claims" />
        <CardBody>
          {claims.length === 0 ? (
            <EmptyState
              title="No Claims Yet"
              description="Submit one above — you'll see its status here once an admin reviews it."
            />
          ) : (
            <Table
              rowKey={(claim) => claim.id}
              columns={[
                { key: "date", header: "Date", render: (claim) => formatDate(claim.createdAt) },
                {
                  key: "category",
                  header: "Category",
                  render: (claim) =>
                    claim.categories.map((c) => CLAIM_CATEGORY_LABEL[c] ?? c).join(", "),
                },
                {
                  key: "amount",
                  header: "Amount",
                  render: (claim) =>
                    claim.approvedAmount != null && claim.approvedAmount !== claim.amount ? (
                      <span>
                        {formatMoney(claim.approvedAmount)}
                        <span className="text-xs text-secondary"> of {formatMoney(claim.amount)} requested</span>
                      </span>
                    ) : (
                      formatMoney(claim.amount)
                    ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (claim) => <Badge tone={STATUS_TONE[claim.status]}>{STATUS_LABEL[claim.status]}</Badge>,
                },
              ]}
              rows={claims}
            />
          )}
        </CardBody>
      </Card>
    </>
  );
}
