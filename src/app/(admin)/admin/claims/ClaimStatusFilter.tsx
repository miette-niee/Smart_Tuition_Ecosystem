"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/Select";

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

export function ClaimStatusFilter({ current }: { current: string }) {
  const router = useRouter();

  return (
    <div className="w-40">
      <Select
        label="Status"
        value={current}
        options={STATUS_OPTIONS}
        onChange={(event) => {
          router.push(`/admin/claims?tab=${event.target.value}`, { scroll: false });
        }}
      />
    </div>
  );
}
