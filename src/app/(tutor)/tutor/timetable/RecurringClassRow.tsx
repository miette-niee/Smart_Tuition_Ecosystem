"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Calendar, Clock, GraduationCap, Pencil, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MetaItem } from "@/components/ui/MetaItem";
import { ActionButton } from "@/components/feature/ActionForm";
import { archiveCourseOffering, deleteCourseOffering } from "@/services/actions/timetable";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";
import type { TutorOfferingRow } from "@/services/queries/tutor";

export function RecurringClassRow({
  offering,
}: {
  offering: TutorOfferingRow;
}) {
  const router = useRouter();
  const displayName = courseOfferingDisplayName(offering.name, offering.subject.name);

  const stop = (event: React.MouseEvent) => event.stopPropagation();

  return (
    <li
      onClick={() => router.push(`/tutor/classes/${offering.id}`)}
      className="flex cursor-pointer flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-primary">{displayName}</p>
          <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
            <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            {offering.subject.gradeLevel.label}
          </span>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
          <MetaItem icon={Calendar}>{DAY_NAMES[offering.dayOfWeek]}</MetaItem>
          <MetaItem icon={Clock}>
            {formatTimeRange(offering.startTime, offering.endTime)}
          </MetaItem>
          {offering.room && <MetaItem icon={Building2}>{offering.room.name}</MetaItem>}
          <MetaItem icon={Users}>
            {offering._count.enrolments}/{offering.capacity}
          </MetaItem>
        </p>
      </div>

      <div onClick={stop} className="flex items-center gap-2">
        <Link href={`/tutor/timetable/${offering.id}/edit`}>
          <Button variant="secondary" size="sm" icon={Pencil}>
            Edit
          </Button>
        </Link>
        <ActionButton
          action={archiveCourseOffering}
          fields={{ id: offering.id }}
          label="Archive"
          icon="archive"
          variant="secondary"
          confirm={`Archive ${displayName}? It moves to the Archived filter on Classes and comes off your live timetable — you can restore it later.`}
        />
        <ActionButton
          action={deleteCourseOffering}
          fields={{ id: offering.id }}
          label="Delete"
          icon="delete"
          variant="danger"
          confirm={`Delete ${displayName}? Its enrolments, sessions, attendance, homework and quizzes are all deleted with it — this cannot be undone.`}
        />
      </div>
    </li>
  );
}
