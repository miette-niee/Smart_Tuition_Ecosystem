import Link from "next/link";
import { UserCog, Wallet } from "lucide-react";
import { ApprovalKind, Role, RequestStatus } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { Button } from "@/components/ui/Button";
import { prisma } from "@/models/db/prisma";
import {
  listDecidedMCApplications,
  listPendingMCApplications,
} from "@/services/queries/admin";
import { autoRejectStaleRequests } from "@/services/actions/mc";
import {
  pageMeta,
  parseTableParams,
  type RawSearchParams,
} from "@/services/queries/table";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { requestChanges } from "@/components/ui/Trend";
import { getRequestMomentum } from "@/services/queries/trends";
import { EmptyState } from "@/components/ui/EmptyState";
import { PendingMCTable } from "./PendingMCTable";
import { DecidedMCTable } from "./DecidedMCTable";
import { MCStatusFilter } from "./MCStatusFilter";
import { MCApplicantFilter } from "./MCApplicantFilter";
import { needsAttention } from "@/services/leave/rules";
import { humanise } from "@/lib/format";
import { oldestDate, requestInsight } from "@/lib/statInsights";

export default async function AdminMCPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const raw = await searchParams;
  const tab =
    raw.tab === "APPROVED" || raw.tab === "REJECTED" ? raw.tab : "PENDING";
  const applicantFilter = typeof raw.applicant === "string" ? raw.applicant : "";
  const highlight = typeof raw.highlight === "string" ? raw.highlight : undefined;

  const autoRejected = await autoRejectStaleRequests();

  const params = parseTableParams(
    { ...raw, status: tab === "PENDING" ? undefined : tab },
    { filterKeys: ["status"] },
  );

  const [pending, decided, counts, momentum] = await Promise.all([
    listPendingMCApplications(),
    tab === "PENDING"
      ? Promise.resolve({ rows: [], total: 0 })
      : listDecidedMCApplications(params),
    prisma.approvalRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
      where: { requestKind: "LEAVE" },
    }),
    getRequestMomentum(ApprovalKind.LEAVE),
  ]);

  const countFor = (status: RequestStatus) =>
    counts.find((row) => row.status === status)?._count._all ?? 0;

  const statusCounts = {
    PENDING: pending.length,
    APPROVED: countFor(RequestStatus.APPROVED),
    REJECTED: countFor(RequestStatus.REJECTED),
  };

  const overdue = pending.filter((row) => needsAttention(row.createdAt));
  const applicantOptions = [
    ...new Set(pending.map((row) => row.applicantRole)),
  ]
    .map((role) => ({ value: role, label: humanise(role) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const filteredPending = applicantFilter
    ? pending.filter((row) => row.applicantRole === applicantFilter)
    : pending;

  return (
    <>
      <PageHeader
        title="MC Approvals"
        description="Approving marks every overlapping class as excused. Fees are never adjusted automatically."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/mc/leave">
              <Button variant="secondary" icon={Wallet}>
                Entitlement and Payroll
              </Button>
            </Link>
            <Link href="/admin/mc/cover">
              <Button variant="secondary" icon={UserCog}>
                Cover and Patterns
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Awaiting Decision"
          value={pending.length}
          changes={requestChanges(momentum, RequestStatus.PENDING)}
          insight={requestInsight(RequestStatus.PENDING, statusCounts, oldestDate(pending.map((row) => row.createdAt)))}
          detail={
            overdue.length > 0
              ? `${overdue.length} waiting more than 3 days`
              : "Nothing overdue"
          }
          tone="warning"
          href="/admin/mc?tab=PENDING"
        />
        <StatCard
          label="Approved"
          value={countFor(RequestStatus.APPROVED)}
          changes={requestChanges(momentum, RequestStatus.APPROVED)}
          insight={requestInsight(RequestStatus.APPROVED, statusCounts, null)}
          detail="Classes marked excused"
          tone="success"
          href="/admin/mc?tab=APPROVED"
        />
        <StatCard
          label="Rejected"
          value={countFor(RequestStatus.REJECTED)}
          changes={requestChanges(momentum, RequestStatus.REJECTED)}
          insight={requestInsight(RequestStatus.REJECTED, statusCounts, null)}
          detail="Reopen one from that tab"
          tone="error"
          href="/admin/mc?tab=REJECTED"
        />
      </div>

      {autoRejected > 0 && (
        <div className="rounded-lg border border-warning/30 bg-warning-surface p-4">
          <p className="text-sm font-medium text-warning">
            {autoRejected} request{autoRejected === 1 ? " was" : "s were"}{" "}
            closed automatically
          </p>
          <p className="mt-1 text-sm text-primary">
            Their requested date arrived before anyone reviewed them. They are
            in the Rejected tab and can be reopened.
          </p>
        </div>
      )}

      {tab === "PENDING" ? (
        <Card>
          <CardHeader
            title="Pending"
            description="Oldest first, so nobody waits longer than they should."
          />
          <CardBody>
            {filteredPending.length === 0 ? (
              <EmptyState
                title="Nothing to Review"
                description="New applications from students, tutors and drivers land here."
              />
            ) : (
              <PendingMCTable
                toolbarLeading={
                  <>
                    <MCStatusFilter current={tab} />
                    <MCApplicantFilter
                      current={applicantFilter}
                      options={applicantOptions}
                    />
                  </>
                }
                rows={filteredPending.map((application) => ({
                  id: application.id,
                  applicantId: application.applicant.id,
                  applicantName: application.applicant.name,
                  applicantRole: application.applicantRole,
                  onBehalfOfName: application.onBehalfOfName,
                  dateFrom: application.dateFrom,
                  dateTo: application.dateTo,
                  dayPart: application.dayPart,
                  reason: application.reason,
                  attachmentUrl: application.attachmentUrl,
                  categoryLabel: application.category?.label ?? null,
                  leaveTypeLabel: application.leaveType?.label ?? null,
                  createdAt: application.createdAt,
                }))}
                highlightId={highlight}
              />
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title={tab === "APPROVED" ? "Approved" : "Rejected"}
            description={
              tab === "APPROVED"
                ? "Every overlapping class was marked excused when these were approved."
                : "Reopening one puts it back in the pending queue for another decision."
            }
          />
          <CardBody>
            <DecidedMCTable
              toolbarLeading={<MCStatusFilter current={tab} />}
              rows={decided.rows}
              meta={pageMeta(params, decided.total)}
            />
          </CardBody>
        </Card>
      )}
    </>
  );
}
