"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function GradebookFilters({
  subject,
  standard,
  subjectOptions,
  standardOptions,
}: {
  subject: string;
  standard: string;
  subjectOptions: SelectOption[];
  standardOptions: SelectOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function setParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-40">
        <Select
          label="Standard"
          value={standard}
          placeholder="All Standards"
          options={standardOptions}
          onChange={(event) => setParam("standard", event.target.value)}
        />
      </div>
      <div className="w-40">
        <Select
          label="Subject"
          value={subject}
          placeholder="All Subjects"
          options={subjectOptions}
          onChange={(event) => setParam("subject", event.target.value)}
        />
      </div>
    </div>
  );
}
