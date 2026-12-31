import Link from "next/link";
import { Plus } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorOfferings } from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { AssignedWorkFilters } from "../homework/AssignedWorkFilters";
import { ClassesStatusFilter } from "@/components/feature/ClassesStatusFilter";
import { TutorClassesGrid } from "./TutorClassesGrid";

export default async function TutorClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ standard?: string; subject?: string; status?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { standard, subject, status: rawStatus } = await searchParams;
  const status: "active" | "archived" = rawStatus === "archived" ? "archived" : "active";
  const allOfferings = await getTutorOfferings(tutorId, status);

  const standardOptions = [
    ...new Map(
      allOfferings.map((offering) => [
        offering.subject.gradeLevel.id,
        {
          value: offering.subject.gradeLevel.id,
          label: offering.subject.gradeLevel.label,
          sortOrder: offering.subject.gradeLevel.sortOrder,
        },
      ]),
    ).values(),
  ]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ value, label }) => ({ value, label }));
  const subjectOptions = [
    ...new Map(
      allOfferings.map((offering) => [
        offering.subject.name,
        { value: offering.subject.name, label: offering.subject.name },
      ]),
    ).values(),
  ];

  const offerings = allOfferings.filter((offering) => {
    if (standard && offering.subject.gradeLevel.id !== standard) return false;
    if (subject && offering.subject.name !== subject) return false;
    return true;
  });

  const reorderable = status === "active" && !standard && !subject;

  return (
    <>
      <PageHeader
        title="Classes"
        description="Post to a class's stream — students see it and can comment or react."
        action={
          <Link href="/tutor/timetable/new">
            <Button icon={Plus}>Create Class</Button>
          </Link>
        }
      />

      <div className="flex flex-wrap gap-3">
        <ClassesStatusFilter status={status} />
        {(standardOptions.length > 1 || subjectOptions.length > 1) && (
          <AssignedWorkFilters
            subject={subject ?? ""}
            standard={standard ?? ""}
            subjectOptions={subjectOptions}
            standardOptions={standardOptions}
          />
        )}
      </div>

      {offerings.length === 0 ? (
        <EmptyState
          title={status === "archived" ? "Nothing Archived" : "No Classes Yet"}
          description={
            status === "archived"
              ? "A class you archive from Timetable shows up here."
              : "Classes you teach appear here once set up in your timetable."
          }
        />
      ) : (
        <TutorClassesGrid
          key={offerings.map((offering) => offering.id).join(",")}
          offerings={offerings.map((offering) => ({
            id: offering.id,
            name: offering.name,
            subjectName: offering.subject.name,
            gradeLevel: offering.subject.gradeLevel.label,
            dayOfWeek: offering.dayOfWeek,
            startTime: offering.startTime,
            endTime: offering.endTime,
            room: offering.room?.name ?? null,
            enrolled: offering._count.enrolments,
            capacity: offering.capacity,
          }))}
          archived={status === "archived"}
          reorderable={reorderable}
        />
      )}
    </>
  );
}
