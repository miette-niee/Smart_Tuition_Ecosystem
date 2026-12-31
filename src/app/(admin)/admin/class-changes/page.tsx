import { RequestStatus, Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listClassChangeRequests } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { requestChanges } from "@/components/ui/Trend";
import { oldestDate, requestInsight } from "@/lib/statInsights";
import { requestMomentum } from "@/lib/insights";
import { startOfWeek } from "@/lib/dateTime";
import { ClassChangesFilter } from "./ClassChangesFilter";
import { ClassChangesTable } from "./ClassChangesTable";

export default async function AdminClassChangesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; level?: string; subject?: string; highlight?: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const { tab: rawTab, level: rawLevel, subject: rawSubject, highlight } = await searchParams;
  const tab =
    rawTab === RequestStatus.APPROVED || rawTab === RequestStatus.REJECTED
      ? rawTab
      : RequestStatus.PENDING;

  const requests = await listClassChangeRequests();

  const standards = [
    ...new Set(
      requests.map((row) => row.fromCourseOffering.subject.gradeLevel.label),
    ),
  ].sort();
  const level = rawLevel && standards.includes(rawLevel) ? rawLevel : "";

  const subjectNames = [
    ...new Set(requests.map((row) => row.fromCourseOffering.subject.name)),
  ].sort();
  const subject = rawSubject && subjectNames.includes(rawSubject) ? rawSubject : "";

  const matchesFilters = (row: (typeof requests)[number]) =>
    (level === "" || row.fromCourseOffering.subject.gradeLevel.label === level) &&
    (subject === "" || row.fromCourseOffering.subject.name === subject);

  const countFor = (status: RequestStatus) =>
    requests.filter((row) => row.status === status && matchesFilters(row)).length;
  const rows = requests.filter((row) => row.status === tab && matchesFilters(row));

  const momentum = requestMomentum(
    requests.filter((row) => matchesFilters(row)),
    startOfWeek(),
  );

  const statusCounts = {
    PENDING: countFor(RequestStatus.PENDING),
    APPROVED: countFor(RequestStatus.APPROVED),
    REJECTED: countFor(RequestStatus.REJECTED),
  };
  const oldestPending = oldestDate(
    requests
      .filter((row) => row.status === RequestStatus.PENDING && matchesFilters(row))
      .map((row) => row.createdAt),
  );

  const TABS = [
    {
      value: RequestStatus.PENDING,
      label: "Pending",
      tone: "warning" as const,
      count: countFor(RequestStatus.PENDING),
      detail: "Awaiting sign-off",
    },
    {
      value: RequestStatus.APPROVED,
      label: "Approved",
      tone: "success" as const,
      count: countFor(RequestStatus.APPROVED),
      detail: "Enrolment moved",
    },
    {
      value: RequestStatus.REJECTED,
      label: "Rejected",
      tone: "error" as const,
      count: countFor(RequestStatus.REJECTED),
      detail: "Stayed in the original slot",
    },
  ];

  return (
    <>
      <PageHeader
        title="Class Changes"
        description="Approving drops the student's current slot and enrols them in the new one."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {TABS.map((entry) => (
          <StatCard
            key={entry.value}
            label={entry.label}
            value={entry.count}
            tone={entry.tone}
            changes={requestChanges(momentum, entry.value)}
            insight={requestInsight(entry.value, statusCounts, oldestPending)}
            detail={
              entry.value === RequestStatus.PENDING && entry.count === 0
                ? "Nothing waiting"
                : entry.detail
            }
            href={`/admin/class-changes?tab=${entry.value}`}
          />
        ))}
      </div>

      <ClassChangesFilter
        current={tab}
        level={level}
        standards={standards}
        subject={subject}
        subjects={subjectNames}
      />

      <Card>
        <CardHeader
          title={TABS.find((entry) => entry.value === tab)!.label}
          description={
            tab === RequestStatus.PENDING
              ? "Oldest first. Approving re-checks availability and the student's timetable before moving them."
              : "A decision cannot be changed — the student raises a new request instead."
          }
        />
        <CardBody>
          <ClassChangesTable rows={rows} pending={tab === RequestStatus.PENDING} highlightId={highlight} />
        </CardBody>
      </Card>
    </>
  );
}
