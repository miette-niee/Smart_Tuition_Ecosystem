"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

export function SessionReplacementFilters({
  tab,
  level,
  standards,
  tutor,
  tutors,
  statusOptions,
}: {
  tab: string;
  level: string;
  standards: string[];
  tutor: string;
  tutors: { id: string; name: string }[];
  statusOptions: { value: string; label: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function apply(changes: { tab?: string; level?: string; tutor?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    const nextTab = changes.tab ?? tab;
    const nextLevel = changes.level ?? level;
    const nextTutor = changes.tutor ?? tutor;
    params.set("tab", nextTab);
    if (nextLevel) params.set("level", nextLevel);
    else params.delete("level");
    if (nextTutor) params.set("tutor", nextTutor);
    else params.delete("tutor");
    router.push(`/admin/session-replacements?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-40">
        <Select
          label="Status"
          value={tab}
          options={statusOptions}
          onChange={(event) => apply({ tab: event.target.value })}
        />
      </div>
      <div className="w-40">
        <Select
          label="Standard"
          value={level}
          options={standards.map((value) => ({ value, label: value }))}
          placeholder="All Standards"
          onChange={(event) => apply({ level: event.target.value })}
        />
      </div>
      <div className="w-40">
        <Select
          label="Tutor"
          value={tutor}
          options={tutors.map((t) => ({ value: t.id, label: t.name }))}
          placeholder="All Tutors"
          onChange={(event) => apply({ tutor: event.target.value })}
        />
      </div>
    </div>
  );
}
