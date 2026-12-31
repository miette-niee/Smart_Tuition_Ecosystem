import Link from "next/link";
import { AlertTriangle, ArrowLeft, Calendar, Clock, MapPin, Users } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getCoverGaps,
  getLeaveFrequency,
  listCoverRequests,
  type LeaveFrequencyRow,
} from "@/services/queries/cover";
import { getLeaveDaysWarningThreshold } from "@/services/queries/settings";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, type Column } from "@/components/ui/Table";
import { MetaItem } from "@/components/ui/MetaItem";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { CoverPicker, NobodyFree } from "./CoverPicker";
import { NoVolunteers, Volunteers } from "./Volunteers";
import { LeavePatternFilters } from "./LeavePatternFilters";
import {
  DAY_NAMES,
  formatDate,
  formatTimeRange,
  humanise,
} from "@/lib/format";
import { FilterBar } from "@/components/ui/FilterBar";
import { plural, shareOf } from "@/lib/statInsights";

export default async function CoverPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; sort?: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const { role, sort } = await searchParams;
  const roleFilter =
    role === Role.STUDENT ||
    role === Role.TUTOR ||
    role === Role.DRIVER ||
    role === Role.ADMIN
      ? role
      : "";
  const sortOrder = sort === "least" ? "least" : "most";

  const [gaps, daysThreshold, volunteers] = await Promise.all([
    getCoverGaps(),
    getLeaveDaysWarningThreshold(),
    listCoverRequests(),
  ]);
  const frequency = await getLeaveFrequency(roleFilter || undefined, {
    daysThreshold,
    order: sortOrder,
  });

  const offersByGap = new Map<string, typeof volunteers>();
  for (const request of volunteers) {
    const list = offersByGap.get(request.coverId) ?? [];
    list.push(request);
    offersByGap.set(request.coverId, list);
  }

  const unassigned = gaps.filter((gap) => !gap.assigned);
  const studentsAffected = unassigned.reduce(
    (sum, gap) => sum + gap.students,
    0,
  );

  const columns: Column<LeaveFrequencyRow>[] = [
    {
      key: "name",
      header: "Person",
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/admin/users/${row.id}`}
            className="block truncate font-medium text-primary hover:underline"
          >
            {row.name}
          </Link>
          <p className="text-xs text-secondary">{humanise(row.role)}</p>
        </div>
      ),
    },
    {
      key: "flag",
      header: "",
      hideLabelOnMobile: true,
      render: (row) =>
        row.flagged ? (
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-error"
            aria-label="Frequent leave"
          />
        ) : null,
    },
    {
      key: "total",
      header: "Requests",
      render: (row) => (
        <span className={row.total >= 4 ? "font-medium text-warning" : ""}>
          {row.total}
        </span>
      ),
    },
    { key: "approved", header: "Approved", render: (row) => row.approved },
    { key: "rejected", header: "Rejected", render: (row) => row.rejected },
    {
      key: "pending",
      header: "Pending",
      render: (row) =>
        row.pending > 0 ? (
          <span className="text-warning">{row.pending}</span>
        ) : (
          "—"
        ),
    },
    {
      key: "days",
      header: "Days Taken",
      render: (row) => (row.daysTaken > 0 ? row.daysTaken : "—"),
    },
    {
      key: "last",
      header: "Most Recent",
      render: (row) =>
        row.lastRequested ? (
          <span className="inline-flex items-center gap-1 text-secondary">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {formatDate(row.lastRequested)}
          </span>
        ) : (
          <span className="text-secondary">—</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/admin/mc"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            MC Approvals
          </Link>
        }
        title="Cover and Leave Patterns"
        description="Classes left without a tutor by approved leave, and who is asking for leave most often."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Needs Cover"
          value={unassigned.length}
          detail={
            unassigned.length === 0
              ? "Every class has somebody"
              : `${studentsAffected} students affected`
          }
          tone={unassigned.length > 0 ? "error" : "success"}
          insight={unassigned[0] ? `Next on ${formatDate(unassigned[0].date)}` : "Nothing left to cover"}
        />
        <StatCard
          label="Covered"
          value={gaps.length - unassigned.length}
          detail="A stand-in is assigned"
          insight={shareOf(gaps.length - unassigned.length, gaps.length, "upcoming gaps")}
          tone="success"
        />
        <StatCard
          label="People on Leave"
          value={new Set(gaps.map((gap) => gap.absentTutor)).size}
          detail="With upcoming classes"
          insight={`${plural(gaps.length, "class", "classes")} to cover`}
        />
      </div>

      <Card>
        <CardHeader
          title="Classes Needing Cover"
          description="Only tutors free at that exact hour can be assigned."
        />
        <CardBody>
          {gaps.length === 0 ? (
            <EmptyState
              title="No Gaps to Fill"
              description="Approved tutor leave creates a slot here for every class it affects."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {gaps.map((gap) => {
                const anyoneFree = gap.candidates.some(
                  (candidate) => candidate.free,
                );
                return (
                  <li
                    key={gap.id}
                    className="rounded-lg border border-border p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-medium text-primary">
                          {gap.subject}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary">
                          <MetaItem icon={Calendar}>
                            {DAY_NAMES[gap.date.getUTCDay()]} {formatDate(gap.date)}
                          </MetaItem>
                          <MetaItem icon={Clock}>
                            {formatTimeRange(gap.startTime, gap.endTime)}
                          </MetaItem>
                          {gap.room && (
                            <MetaItem icon={MapPin}>{gap.room}</MetaItem>
                          )}
                        </div>
                        <p className="mt-2.5 text-sm text-secondary">
                          {gap.absentTutor} is away — {gap.leaveLabel.toLowerCase()}
                        </p>
                        <p className="mt-2 text-xs text-secondary">
                          <MetaItem icon={Users}>
                            {gap.students} student
                            {gap.students === 1 ? "" : "s"} expecting this class
                          </MetaItem>
                        </p>
                      </div>

                      {gap.assigned ? (
                        <Badge tone="success">
                          Covered by {gap.coverTutorName}
                        </Badge>
                      ) : (
                        <Badge tone="error">Needs cover</Badge>
                      )}
                    </div>

                    <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
                      {gap.assigned ? null : offersByGap.has(gap.id) ? (
                        <Volunteers requests={offersByGap.get(gap.id)!} />
                      ) : (
                        <NoVolunteers />
                      )}

                      {anyoneFree ? (
                        <CoverPicker
                          gap={{
                            id: gap.id,
                            assigned: gap.assigned,
                            coverTutorId: gap.coverTutorId,
                            candidates: gap.candidates,
                          }}
                        />
                      ) : (
                        <NobodyFree />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Who Asks for Leave Most"
          description={`Every application counted, refused ones included — a pattern of being turned down is a signal too. Flagged at four or more requests, or over ${daysThreshold} days taken.`}
        />
        <FilterBar>
          <LeavePatternFilters
            role={roleFilter}
            sortOrder={sortOrder}
            roleOptions={[
              { value: "", label: "All Roles" },
              { value: Role.STUDENT, label: "Students" },
              { value: Role.TUTOR, label: "Tutors" },
              { value: Role.DRIVER, label: "Drivers" },
              { value: Role.ADMIN, label: "Staff" },
            ]}
          />
        </FilterBar>
        <CardBody className="pt-0">
          <Table
            columns={columns}
            rows={frequency}
            rowKey={(row) => row.id}
            caption="Leave requests by person"
            empty={
              <FilteredEmptyState
                filterKeys={["role"]}
                emptyTitle="Nobody Has Applied Yet"
                emptyDescription="Applications from any role appear here once filed."
              />
            }
          />
        </CardBody>
      </Card>
    </>
  );
}
