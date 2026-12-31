"use client";

import { useRouter } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

const SORT_OPTIONS: SelectOption[] = [
  { value: "date_desc", label: "Newest first" },
  { value: "date_asc", label: "Oldest first" },
  { value: "score_desc", label: "Highest score" },
  { value: "score_asc", label: "Lowest score" },
];

export function ResultsFilters({
  subject,
  sort,
  subjectOptions,
}: {
  subject: string;
  sort: string;
  subjectOptions: SelectOption[];
}) {
  const router = useRouter();

  function go(next: { subject?: string; sort?: string }) {
    const params = new URLSearchParams();
    const nextSubject = next.subject ?? subject;
    const nextSort = next.sort ?? sort;
    if (nextSubject) params.set("subject", nextSubject);
    if (nextSort && nextSort !== "date_desc") params.set("sort", nextSort);
    const query = params.toString();
    router.push(`/student/results${query ? `?${query}` : ""}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-40">
        <Select
          label="Subject"
          value={subject}
          onChange={(event) => go({ subject: event.target.value })}
          placeholder="All Subjects"
          options={subjectOptions}
        />
      </div>
      <div className="w-40">
        <Select
          label="Sort By"
          value={sort}
          onChange={(event) => go({ sort: event.target.value })}
          options={SORT_OPTIONS}
        />
      </div>
    </div>
  );
}
