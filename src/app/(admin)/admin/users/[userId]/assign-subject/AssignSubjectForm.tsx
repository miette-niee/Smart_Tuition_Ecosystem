"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Select } from "@/components/ui/Select";
import { assignTutorSubjects } from "@/services/actions/teaching";

export function AssignSubjectForm({
  tutorId,
  userId,
  standards,
  subjectsByStandard,
}: {
  tutorId: string;
  userId: string;
  standards: { value: string; label: string }[];
  subjectsByStandard: Record<string, { id: string; name: string; alreadyTaught: boolean }[]>;
}) {
  const router = useRouter();
  const [standardId, setStandardId] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const subjectsForStandard = standardId ? (subjectsByStandard[standardId] ?? []) : [];

  function toggle(subjectId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(subjectId)) next.delete(subjectId);
      else next.add(subjectId);
      return next;
    });
  }

  return (
    <ActionForm
      action={assignTutorSubjects}
      submitLabel={selected.size > 0 ? `Assign (${selected.size})` : "Assign"}
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not assign those subjects"
      extraValid={selected.size > 0}
      onSuccess={() => router.push(`/admin/users/${userId}`)}
    >
      <input type="hidden" name="tutorId" value={tutorId} />
      {[...selected].map((subjectId) => (
        <input key={subjectId} type="hidden" name="subjectIds" value={subjectId} />
      ))}

      <div className="max-w-sm">
        <Select
          label="Standard"
          value={standardId}
          onChange={(event) => setStandardId(event.target.value)}
          options={standards}
          placeholder="Choose a Standard"
        />
      </div>

      {standardId && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {subjectsForStandard.length === 0 ? (
            <p className="text-sm text-secondary sm:col-span-2 lg:col-span-3">
              This Standard has no subjects yet.
            </p>
          ) : (
            subjectsForStandard.map((subject) =>
              subject.alreadyTaught ? (
                <span
                  key={subject.id}
                  className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface px-3 text-secondary"
                >
                  Already teaching {subject.name}
                </span>
              ) : (
                <label
                  key={subject.id}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(subject.id)}
                    onChange={() => toggle(subject.id)}
                    className="h-4 w-4 accent-[var(--color-action)]"
                  />
                  <span className="text-sm text-primary">{subject.name}</span>
                </label>
              ),
            )
          )}
        </div>
      )}
    </ActionForm>
  );
}
