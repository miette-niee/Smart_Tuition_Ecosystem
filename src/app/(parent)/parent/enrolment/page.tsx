import { Clock, GraduationCap, User } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { resolveSelectedChild } from "@/services/queries/parent";
import { getEnrolmentOptions } from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ChildSwitcher } from "@/components/feature/ChildSwitcher";
import { ActionButton } from "@/components/feature/ActionForm";
import { AvailableClasses, type EnrolledSlot } from "@/components/feature/AvailableClasses";
import { SectionFilters } from "@/components/feature/SectionFilters";
import { cancelPendingDrop, requestDropCourse } from "@/services/actions/enrolment";
import { startOfNextBillingPeriod } from "@/services/billing/periods";
import { DAY_NAMES, formatDate, formatTimeRange } from "@/lib/format";

function timeBucket(startMinutes: number): "morning" | "afternoon" | "evening" {
  if (startMinutes < 12 * 60) return "morning";
  if (startMinutes < 17 * 60) return "afternoon";
  return "evening";
}

const TIME_OPTIONS = [
  { value: "morning", label: "Morning (before 12PM)" },
  { value: "afternoon", label: "Afternoon (12–5PM)" },
  { value: "evening", label: "Evening (after 5PM)" },
];

export default async function ParentEnrolmentPage({
  searchParams,
}: {
  searchParams: Promise<{
    child?: string;
    subject?: string;
    day?: string;
    time?: string;
    tutor?: string;
  }>;
}) {
  const user = await requireRole(Role.PARENT);
  const { child, subject, day, time, tutor } = await searchParams;
  const { children, selected } = await resolveSelectedChild(user.id, child);

  if (!selected) {
    return (
      <>
        <PageHeader title="Enrolment" />
        <EmptyState
          title="No Children Linked to Your Account"
          description="Ask the center to link your child's account to yours."
        />
      </>
    );
  }

  const { offerings, enrolledIds, pendingDropByOfferingId, gradeLabel } =
    await getEnrolmentOptions(selected.studentId);
  const enrolled = offerings.filter((offering) => enrolledIds.has(offering.id));
  const availableAll = offerings.filter((offering) => !enrolledIds.has(offering.id));

  const enrolledSubjectSlot: Record<string, EnrolledSlot> = {};
  for (const offering of enrolled) {
    enrolledSubjectSlot[offering.subject.id] = {
      offeringId: offering.id,
      dayOfWeek: offering.dayOfWeek,
      startTime: offering.startTime,
      endTime: offering.endTime,
      tutorName: offering.tutor.user.name,
    };
  }

  const subjectOptions = [...new Set(availableAll.map((o) => o.subject.name))]
    .sort()
    .map((name) => ({ value: name, label: name }));
  const tutorOptions = [...new Set(availableAll.map((o) => o.tutor.user.name))]
    .sort()
    .map((name) => ({ value: name, label: name }));
  const dayOptions = [...new Set(availableAll.map((o) => o.dayOfWeek))]
    .sort((a, b) => a - b)
    .map((value) => ({ value: String(value), label: DAY_NAMES[value] }));

  const available = availableAll.filter(
    (offering) =>
      (!subject || offering.subject.name === subject) &&
      (!day || String(offering.dayOfWeek) === day) &&
      (!time || timeBucket(offering.startTime) === time) &&
      (!tutor || offering.tutor.user.name === tutor),
  );

  return (
    <>
      <PageHeader
        title="Enrolment"
        description={`Add or drop classes on behalf of ${selected.name}.`}
      />

      <ChildSwitcher options={children} selectedId={selected.studentId} />

      <Card>
        <CardHeader title={`${selected.name}'s classes`} />
        <CardBody>
          {enrolled.length === 0 ? (
            <EmptyState
              title="Not Enrolled in Anything Yet"
              description="Pick a class from the list below."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {enrolled.map((offering) => {
                const pendingDropAt = pendingDropByOfferingId.get(offering.id);
                const previewEffectiveAt = startOfNextBillingPeriod();
                return (
                  <li
                    key={offering.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-bg p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary">
                        {offering.subject.name}{" "}
                        <span className="inline-flex items-center gap-1.5 font-normal text-secondary">
                          <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                          {offering.subject.gradeLevel.label}
                        </span>
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-sm text-secondary">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {DAY_NAMES[offering.dayOfWeek]}{" "}
                        {formatTimeRange(offering.startTime, offering.endTime)} ·{" "}
                        <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {offering.tutor.user.name}
                      </p>
                      {pendingDropAt && (
                        <p className="mt-1 text-xs font-medium text-warning">
                          Stops {formatDate(pendingDropAt)} — Un-Drop below if this was a mistake.
                        </p>
                      )}
                    </div>
                    {pendingDropAt ? (
                      <ActionButton
                        action={cancelPendingDrop}
                        fields={{
                          courseOfferingId: offering.id,
                          studentId: selected.studentId,
                        }}
                        label="Un-Drop"
                        variant="secondary"
                      />
                    ) : (
                      <ActionButton
                        action={requestDropCourse}
                        fields={{
                          courseOfferingId: offering.id,
                          studentId: selected.studentId,
                        }}
                        label="Drop"
                        icon="drop"
                        variant="danger"
                        confirm={`Dropping ${offering.subject.name} now means the class keeps running for the rest of this billing month and stops on ${formatDate(previewEffectiveAt)} — ${selected.name} comes off the class and next month's invoice won't include it. Fees already invoiced are not adjusted automatically. You can Un-Drop anytime before ${formatDate(previewEffectiveAt)} if this was a mistake, and re-enrol anytime after.`}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <AvailableClasses
        offerings={available}
        gradeLabel={gradeLabel}
        extraFields={{ studentId: selected.studentId }}
        emptyDescription={`${selected.name} is enrolled in everything the center runs for their form.`}
        enrolledSubjectSlot={enrolledSubjectSlot}
        allowChange
        filterKeys={["subject", "day", "time", "tutor"]}
        filters={
          <SectionFilters
            filters={[
              { key: "subject", label: "Subject", placeholder: "All Subjects", options: subjectOptions },
              { key: "day", label: "Date", placeholder: "Any Day", options: dayOptions },
              { key: "time", label: "Time", placeholder: "Any Time", options: TIME_OPTIONS },
              { key: "tutor", label: "Tutor", placeholder: "All Tutors", options: tutorOptions },
            ]}
          />
        }
      />
    </>
  );
}
