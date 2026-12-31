"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function PayrollPeriodFilter({
  period,
  options,
}: {
  period: string;
  options: SelectOption[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <div className="w-40">
      <Select
        label="Period"
        value={period}
        options={options}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          params.set("period", event.target.value);
          router.push(`/admin/payroll?${params.toString()}`, { scroll: false });
        }}
      />
    </div>
  );
}
