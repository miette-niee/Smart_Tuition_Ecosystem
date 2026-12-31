import { RequestStatus, Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listSessionReplacementRequests } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { requestChanges } from "@/components/ui/Trend";
import { oldestDate, requestInsight } from "@/lib/statInsights";
import { requestMomentum } from "@/lib/insights";
import { startOfWeek } from "@/lib/dateTime";
import { SessionReplacementFilters } from "./SessionReplacementFilters";
import { SessionReplacementsTable } from "./SessionReplacementsTable";

export default async function AdminSessionReplacementsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; level?: string; tutor?: string; highlight?: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const { tab: rawTab, level: rawLevel, tutor: rawTutor, highlight } = await searchParams;
  const tab =
    rawTab === RequestStatus.APPROVED || rawTab === RequestStatus.REJECTED
      ? rawTab
      : RequestStatus.PENDING;

  const requests = await listSessionReplacementRequests();

  const standards = [
    ...new Set(
      requests.map(
        (row) => row.originalSession.courseOffering.subject.gradeLevel.label,
      ),
    ),
  ].sort();
  const level = rawLevel && standards.includes(rawLevel) ? rawLevel : "";

  const tutors = [
    ...new Map(
      requests.map((row) => [
        row.originalSession.courseOffering.tutor.user.id,
        row.originalSession.courseOffering.tutor.user.name,
      ]),
    ).entries(),
  ]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const tutor = rawTutor && tutors.some((t) => t.id === rawTutor) ? rawTutor : "";

  const matchesLevel = (row: (typeof requests)[number]) =>
    level === "" ||
    row.originalSession.courseOffering.subject.gradeLevel.label === level;
  const matchesTutor = (row: (typeof requests)[number]) =>
    tutor === "" || row.originalSession.courseOffering.tutor.user.id === tutor;

  const countFor = (status: RequestStatus) =>
    requests.filter(
      (row) => row.status === status && matchesLevel(row) && matchesTutor(row),
    ).length;

  const inTab = requests.filter((row) => row.status === tab);
  const rows = inTab.filter((row) => matchesLevel(row) && matchesTutor(row));

  const momentum = requestMomentum(
    requests.filter((row) => matchesLevel(row) && matchesTutor(row)),
    startOfWeek(),
  );

  const statusCounts = {
    PENDING: countFor(RequestStatus.PENDING),
    APPROVED: countFor(RequestStatus.APPROVED),
    REJECTED: countFor(RequestStatus.REJECTED),
  };
  const oldestPending = oldestDate(
    requests
      .filter((row) => row.status === RequestStatus.PENDING && matchesLevel(row) && matchesTutor(row))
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
      detail: "Booked as a one-time makeup",
    },
    {
      value: RequestStatus.REJECTED,
      label: "Rejected",
      tone: "error" as const,
      count: countFor(RequestStatus.REJECTED),
      detail: "The original class stands",
    },
  ];

  function hrefFor(nextTab: RequestStatus, nextLevel: string) {
    const params = new URLSearchParams({ tab: nextTab });
    if (nextLevel) params.set("level", nextLevel);
    if (tutor) params.set("tutor", tutor);
    return `/admin/session-replacements?${params.toString()}`;
  }

  return (
    <>
      <PageHeader
        title="Reschedule Requests"
        description="A student attends a different already-scheduled session as a one-time makeup. The missed class stays Absent unless they actually show up to the substitute."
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
            href={hrefFor(entry.value, level)}
          />
        ))}
      </div>

      <SessionReplacementFilters
        tab={tab}
        level={level}
        standards={standards}
        tutor={tutor}
        tutors={tutors}
        statusOptions={TABS.map((entry) => ({ value: entry.value, label: entry.label }))}
      />

      <Card>
        <CardHeader
          title={TABS.find((entry) => entry.value === tab)!.label}
          description={
            tab === RequestStatus.PENDING
              ? "Oldest first. Approving books the seat but does not move or cancel either session."
              : "A decision cannot be changed — the student raises a new request instead."
          }
        />
        <CardBody>
          <SessionReplacementsTable rows={rows} pending={tab === RequestStatus.PENDING} highlightId={highlight} />
        </CardBody>
      </Card>
    </>
  );
}
