"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

export function MCApplicantFilter({
  current,
  options,
}: {
  current: string;
  options: { value: string; label: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <div className="w-40">
      <Select
        label="Role"
        value={current}
        placeholder="All Roles"
        options={options}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          params.set("applicant", event.target.value);
          router.push(`/admin/mc?${params.toString()}`, { scroll: false });
        }}
      />
    </div>
  );
}
