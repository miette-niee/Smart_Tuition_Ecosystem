"use client";

import Link from "next/link";
import { GraduationCap, Plus } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ActionButton } from "@/components/feature/ActionForm";
import { SectionFilters, type SectionFilterDef } from "@/components/feature/SectionFilters";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { removeTutorSubject } from "@/services/actions/teaching";
import { FilterBar } from "@/components/ui/FilterBar";

export function TutorSubjectsCard({
  userId,
  subjectsTaught,
  standardOptions,
  subjectOptions,
  canAssignMore,
}: {
  userId: string;
  subjectsTaught: { id: string; subject: string; gradeLevel: string }[];
  standardOptions: { value: string; label: string }[];
  subjectOptions: { value: string; label: string }[];
  canAssignMore: boolean;
}) {
  const filters: SectionFilterDef[] = [
    { key: "taughtStandard", label: "Standard", placeholder: "All Standards", options: standardOptions },
    { key: "taughtSubject", label: "Subject", placeholder: "All Subjects", options: subjectOptions },
  ];

  return (
    <Card>
      <CardHeader
        title="Subjects Taught"
        description="Scopes what this tutor can pick on their own New Class form."
        action={
          canAssignMore && (
            <Link href={`/admin/users/${userId}/assign-subject`}>
              <Button type="button" variant="secondary" size="sm" icon={Plus}>
                Assign Subject
              </Button>
            </Link>
          )
        }
      />
      {(standardOptions.length > 0 || subjectOptions.length > 0) && (
        <FilterBar>
          <SectionFilters filters={filters} />
        </FilterBar>
      )}
      <CardBody className="flex flex-col gap-4 pt-0">
        {subjectsTaught.length === 0 ? (
          <FilteredEmptyState
            filterKeys={["taughtStandard", "taughtSubject"]}
            emptyTitle="Not Assigned to Any Subject"
            emptyDescription="They cannot create a class until assigned above."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {subjectsTaught.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-primary">{row.subject}</p>
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-secondary">
                    <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {row.gradeLevel}
                  </p>
                </div>
                <ActionButton
                  action={removeTutorSubject}
                  fields={{ id: row.id }}
                  label="Remove"
                  icon="delete"
                  variant="danger"
                  confirm={`Remove ${row.subject} from what this tutor can teach?`}
                />
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
