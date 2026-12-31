"use client";

import { useMemo, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionForm } from "@/components/feature/ActionForm";
import { adminEnrolStudents } from "@/services/actions/admin";
import { formatNumber } from "@/lib/format";
import type { LevelStudent } from "@/services/queries/enrolment";

export function StudentChecklist({
  students,
  courseOfferingId,
  seatsLeft,
  className,
}: {
  students: LevelStudent[];
  courseOfferingId: string;
  seatsLeft: number;
  className: string;
}) {
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const shown = useMemo(() => {
    const needle = term.trim().toLowerCase();
    if (!needle) return students;
    return students.filter((student) =>
      student.name.toLowerCase().includes(needle),
    );
  }, [students, term]);

  const available = students.filter((student) => !student.enrolled);
  const overBy = picked.length - seatsLeft;

  function toggle(id: string) {
    setPicked((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  if (students.length === 0) {
    return (
      <EmptyState
        title="No Students in This Standard"
        description="Create the student accounts first, or check they are set to the right level."
      />
    );
  }

  return (
    <ActionForm
      action={adminEnrolStudents}
      submitLabel={
        picked.length === 0
          ? "Add to Class"
          : `Add ${formatNumber(picked.length)} to Class`
      }
      submitIcon={UserPlus}
      errorTitle="Could not add the enrolment"
      onSuccess={() => setPicked([])}
      extraValid={picked.length > 0}
    >
      {({ fieldErrors }) => (
        <>
          <input
            type="hidden"
            name="courseOfferingId"
            value={courseOfferingId}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full min-w-0 sm:w-80">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
                aria-hidden
              />
              <input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Search"
                aria-label="Search students"
                className="h-11 w-full min-w-0 rounded-lg border border-border bg-field pr-3 pl-9 text-sm text-primary placeholder:text-secondary"
              />
            </div>
            <p className="text-sm text-secondary">
              {formatNumber(available.length)} not yet in {className}
            </p>
          </div>

          {fieldErrors?.studentIds && (
            <p className="text-sm text-error">{fieldErrors.studentIds}</p>
          )}

          {overBy > 0 && (
            <p className="rounded-lg border border-warning/30 bg-warning-surface p-3 text-sm text-primary">
              That is {formatNumber(overBy)} more than the{" "}
              {formatNumber(seatsLeft)} seat{seatsLeft === 1 ? "" : "s"} left.
              You can still add them — the class will show as over capacity.
            </p>
          )}

          {shown.length === 0 ? (
            <EmptyState
              title="Nothing Matches Those Filters"
              description="Try a different search term, or clear the filters."
              action={
                <Button variant="secondary" onClick={() => setTerm("")}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <ul className="grid max-h-96 gap-2 overflow-y-auto sm:grid-cols-2">
              {shown.map((student) => {
                const checked = picked.includes(student.id);
                return (
                  <li key={student.id}>
                    <label
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-lg border p-3 text-sm transition",
                        student.enrolled
                          ? "cursor-not-allowed border-border bg-surface text-secondary"
                          : checked
                            ? "cursor-pointer border-primary bg-surface text-primary"
                            : "cursor-pointer border-border text-primary hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="studentIds"
                        value={student.id}
                        checked={student.enrolled || checked}
                        disabled={student.enrolled}
                        onChange={() => toggle(student.id)}
                        className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {student.name}
                      </span>
                      {student.enrolled && <Badge tone="success">Enrolled</Badge>}
                      {!student.enrolled && student.previouslyDropped && (
                        <Badge tone="warning">Dropped before</Badge>
                      )}
                      {!student.enrolled && student.pending && (
                        <Badge>Account pending</Badge>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </ActionForm>
  );
}
