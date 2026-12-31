"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

export function MCStatusFilter({ current }: { current: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <div className="w-40">
      <Select
        label="Status"
        value={current}
        options={STATUS_OPTIONS}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          params.set("tab", event.target.value);
          router.push(`/admin/mc?${params.toString()}`, { scroll: false });
        }}
      />
    </div>
  );
}
