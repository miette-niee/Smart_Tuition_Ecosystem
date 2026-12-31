import { ApprovalKind, Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listPendingClaims, listDecidedClaims } from "@/services/queries/claims";
import { countRequestsByStatus, getRequestMomentum } from "@/services/queries/trends";
import { requestChanges } from "@/components/ui/Trend";
import { reviewClaim } from "@/services/actions/claims";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { ClaimStatusFilter } from "./ClaimStatusFilter";
import { ApproveClaimButton } from "./ApproveClaimButton";
import { CLAIM_CATEGORY_LABEL } from "@/services/claims";
import { ROLE_LABEL } from "@/components/layout/nav";
import { formatDate, formatMoney } from "@/lib/format";
import { oldestDate, requestInsight } from "@/lib/statInsights";

const STATUS_TONE = { PENDING: "warning", APPROVED: "success", REJECTED: "error" } as const;
const STATUS_LABEL = { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" } as const;

export default async function AdminClaimsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const raw = await searchParams;
  const tab = raw.tab === "APPROVED" || raw.tab === "REJECTED" ? raw.tab : "PENDING";

  const [pending, decided, counts, momentum] = await Promise.all([
    listPendingClaims(),
    tab === "PENDING" ? Promise.resolve([]) : listDecidedClaims(),
    countRequestsByStatus(ApprovalKind.EXPENSE_CLAIM),
    getRequestMomentum(ApprovalKind.EXPENSE_CLAIM),
  ]);
  const decidedFiltered = decided.filter((claim) => claim.status === tab);

  return (
    <>
      <PageHeader
        title="Claims"
        description="Approving adds the amount to that person's next payslip. Rejecting leaves pay untouched."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Awaiting Decision"
          value={pending.length}
          detail="Oldest first"
          tone="warning"
          changes={requestChanges(momentum, "PENDING")}
          insight={requestInsight("PENDING", counts, oldestDate(pending.map((claim) => claim.createdAt)))}
          href="/admin/claims?tab=PENDING"
        />
        <StatCard
          label="Approved"
          value={counts.APPROVED}
          changes={requestChanges(momentum, "APPROVED")}
          insight={requestInsight("APPROVED", counts, null)}
          detail="Added to next payslip"
          tone="success"
          href="/admin/claims?tab=APPROVED"
        />
        <StatCard
          label="Rejected"
          value={counts.REJECTED}
          changes={requestChanges(momentum, "REJECTED")}
          insight={requestInsight("REJECTED", counts, null)}
          tone="error"
          href="/admin/claims?tab=REJECTED"
        />
      </div>

      <ClaimStatusFilter current={tab} />

      {tab === "PENDING" ? (
        <Card>
          <CardHeader title="Pending" description="Oldest first." />
          <CardBody>
            {pending.length === 0 ? (
              <EmptyState title="Nothing to Review" description="New claims from tutors and drivers land here." />
            ) : (
              <Table
                rowKey={(claim) => claim.id}
                columns={[
                  {
                    key: "applicant",
                    header: "From",
                    render: (claim) => (
                      <div>
                        <p className="font-medium text-primary">{claim.applicantName}</p>
                        <p className="text-xs text-secondary">{ROLE_LABEL[claim.applicantRole]}</p>
                      </div>
                    ),
                  },
                  {
                    key: "category",
                    header: "Category",
                    render: (claim) =>
                      claim.categories.map((c) => CLAIM_CATEGORY_LABEL[c] ?? c).join(", "),
                  },
                  { key: "amount", header: "Amount", render: (claim) => formatMoney(claim.amount) },
                  {
                    key: "description",
                    header: "Explanation",
                    render: (claim) => (
                      <div className="flex flex-col gap-1">
                        <p className="max-w-xs">{claim.description}</p>
                        {claim.attachments.map((attachment, index) => (
                          <a
                            key={attachment.id}
                            href={attachment.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-secondary underline hover:text-primary"
                          >
                            View receipt{claim.attachments.length > 1 ? ` ${index + 1}` : ""}
                          </a>
                        ))}
                      </div>
                    ),
                  },
                  {
                    key: "actions",
                    header: "Decision",
                    hideLabelOnMobile: true,
                    render: (claim) => (
                      <div className="flex items-center gap-2">
                        <ApproveClaimButton
                          claimId={claim.id}
                          applicantName={claim.applicantName}
                          amount={claim.amount}
                        />
                        <ActionButton
                          action={reviewClaim}
                          fields={{ id: claim.id, decision: "REJECTED" }}
                          label="Reject"
                          icon="reject"
                          variant="danger"
                          confirm={`Reject this claim from ${claim.applicantName}?`}
                        />
                      </div>
                    ),
                  },
                ]}
                rows={pending}
              />
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader title={tab === "APPROVED" ? "Approved" : "Rejected"} />
          <CardBody>
            {decidedFiltered.length === 0 ? (
              <EmptyState title="Nothing Here Yet" description="" />
            ) : (
              <Table
                rowKey={(claim) => claim.id}
                columns={[
                  {
                    key: "applicant",
                    header: "From",
                    render: (claim) => (
                      <div>
                        <p className="font-medium text-primary">{claim.applicantName}</p>
                        <p className="text-xs text-secondary">{ROLE_LABEL[claim.applicantRole]}</p>
                      </div>
                    ),
                  },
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
                  {
                    key: "reviewedAt",
                    header: "Decided",
                    render: (claim) => (claim.reviewedAt ? formatDate(claim.reviewedAt) : "—"),
                  },
                ]}
                rows={decidedFiltered}
              />
            )}
          </CardBody>
        </Card>
      )}
    </>
  );
}
