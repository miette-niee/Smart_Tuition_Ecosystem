"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

export function ClassChangesFilter({
  current,
  level,
  standards,
  subject,
  subjects,
}: {
  current: string;
  level: string;
  standards: string[];
  subject: string;
  subjects: string[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function apply(changes: { tab?: string; level?: string; subject?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    const nextTab = changes.tab ?? current;
    const nextLevel = changes.level ?? level;
    const nextSubject = changes.subject ?? subject;
    params.set("tab", nextTab);
    if (nextLevel) params.set("level", nextLevel);
    else params.delete("level");
    if (nextSubject) params.set("subject", nextSubject);
    else params.delete("subject");
    router.push(`/admin/class-changes?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-40">
        <Select
          label="Status"
          value={current}
          options={STATUS_OPTIONS}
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
          label="Subject"
          value={subject}
          options={subjects.map((value) => ({ value, label: value }))}
          placeholder="All Subjects"
          onChange={(event) => apply({ subject: event.target.value })}
        />
      </div>
    </div>
  );
}
