"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

const OPTIONS = [
  { value: "submitted", label: "Submitted" },
  { value: "not_submitted", label: "Not submitted" },
];

export function SubmissionStatusFilter({ status }: { status: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <div className="w-40">
      <Select
        label="Status"
        value={status}
        placeholder="All"
        options={OPTIONS}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          if (event.target.value) params.set("status", event.target.value);
          else params.delete("status");
          router.push(`${pathname}?${params.toString()}`, { scroll: false });
        }}
      />
    </div>
  );
}
