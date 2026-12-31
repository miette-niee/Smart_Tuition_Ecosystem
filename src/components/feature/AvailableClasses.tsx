import { Clock, GraduationCap, User } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { MetaItem } from "@/components/ui/MetaItem";
import { ActionButton } from "@/components/feature/ActionForm";
import { RequestChangeButton } from "@/components/feature/RequestChangeButton";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { enrolInCourse } from "@/services/actions/enrolment";
import type { getEnrolmentOptions } from "@/services/queries/student";
import { cn } from "@/lib/cn";
import { DAY_NAMES, formatMoney, formatTimeRange } from "@/lib/format";
import { FilterBar } from "@/components/ui/FilterBar";

type Offering = Awaited<
  ReturnType<typeof getEnrolmentOptions>
>["offerings"][number];

export interface EnrolledSlot {
  offeringId: string;
  dayOfWeek: number;
  startTime: number;
  endTime: number;
  tutorName: string;
}

function OfferingRow({
  offering,
  extraFields,
  currentSlot,
  allowChange,
}: {
  offering: Offering;
  extraFields: Record<string, string>;
  currentSlot?: EnrolledSlot;
  allowChange?: boolean;
}) {
  const seatsLeft = offering.capacity - offering._count.enrolments;
  const full = seatsLeft <= 0;
  const blocked = Boolean(currentSlot);

  return (
    <li
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3",
        blocked && !allowChange && "opacity-50",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-primary">
            {offering.subject.name}
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
            <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            {offering.subject.gradeLevel.label}
          </span>
          {blocked ? (
            <Badge tone="success">Enrolled</Badge>
          ) : full ? (
            <Badge tone="error">Full</Badge>
          ) : (
            <Badge>
              {seatsLeft} place{seatsLeft === 1 ? "" : "s"} left
            </Badge>
          )}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
          <MetaItem icon={Clock}>
            {DAY_NAMES[offering.dayOfWeek]}{" "}
            {formatTimeRange(offering.startTime, offering.endTime)}
          </MetaItem>
          <MetaItem icon={User}>{offering.tutor.user.name}</MetaItem>
          <span>{formatMoney(offering.feePerTerm)}/term</span>
        </p>
      </div>
      {blocked ? (
        allowChange && (
          <RequestChangeButton
            fromCourseOfferingId={currentSlot!.offeringId}
            toCourseOfferingId={offering.id}
            toSubjectName={offering.subject.name}
            from={{
              dayOfWeek: currentSlot!.dayOfWeek,
              startTime: currentSlot!.startTime,
              endTime: currentSlot!.endTime,
              tutorName: currentSlot!.tutorName,
            }}
            to={{
              dayOfWeek: offering.dayOfWeek,
              startTime: offering.startTime,
              endTime: offering.endTime,
              tutorName: offering.tutor.user.name,
            }}
            extraFields={extraFields}
          />
        )
      ) : (
        !full && (
          <ActionButton
            action={enrolInCourse}
            fields={{ courseOfferingId: offering.id, ...extraFields }}
            label="Enrol"
            icon="add"
            variant="success"
          />
        )
      )}
    </li>
  );
}

export function AvailableClasses({
  offerings,
  gradeLabel,
  extraFields = {},
  emptyDescription,
  enrolledSubjectSlot = {},
  allowChange = false,
  filters,
  filterKeys = [],
}: {
  offerings: Offering[];
  gradeLabel: string;
  extraFields?: Record<string, string>;
  emptyDescription: string;
  enrolledSubjectSlot?: Record<string, EnrolledSlot>;
  allowChange?: boolean;
  filters?: React.ReactNode;
  filterKeys?: string[];
}) {
  return (
    <Card>
      <CardHeader
        title={`Available for ${gradeLabel}`}
        description="Full classes and clashes with the timetable are blocked when you enrol."
      />
      {filters && <FilterBar>{filters}</FilterBar>}
      <CardBody className={cn(filters && "pt-0")}>
        {offerings.length === 0 ? (
          <FilteredEmptyState
            filterKeys={filterKeys}
            emptyTitle={`No ${gradeLabel} classes left to join`}
            emptyDescription={emptyDescription}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {offerings.map((offering) => (
              <OfferingRow
                key={offering.id}
                offering={offering}
                extraFields={extraFields}
                currentSlot={enrolledSubjectSlot[offering.subject.id]}
                allowChange={allowChange}
              />
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
