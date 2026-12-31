"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function LeavePatternFilters({
  role,
  sortOrder,
  roleOptions,
}: {
  role: string;
  sortOrder: string;
  roleOptions: SelectOption[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function go(next: { role?: string; sort?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    const nextRole = next.role ?? role;
    const nextSort = next.sort ?? sortOrder;
    if (nextRole) params.set("role", nextRole);
    else params.delete("role");
    params.set("sort", nextSort);
    router.push(`/admin/mc/cover?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-40">
        <Select
          label="Role"
          value={role}
          options={roleOptions}
          onChange={(event) => go({ role: event.target.value })}
        />
      </div>
      <div className="w-40">
        <Select
          label="Sort"
          value={sortOrder}
          options={[
            { value: "most", label: "Most" },
            { value: "least", label: "Least" },
          ]}
          onChange={(event) => go({ sort: event.target.value })}
        />
      </div>
    </div>
  );
}
