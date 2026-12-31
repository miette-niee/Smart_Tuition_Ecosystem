"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function UnbilledPeriodFilter({
  period,
  options,
  standard,
  standardOptions,
}: {
  period: string;
  options: SelectOption[];
  standard: string;
  standardOptions: SelectOption[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function apply(changes: { unbilledPeriod?: string; standard?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    const nextPeriod = changes.unbilledPeriod ?? period;
    const nextStandard = changes.standard ?? standard;
    params.set("unbilledPeriod", nextPeriod);
    if (nextStandard) params.set("standard", nextStandard);
    else params.delete("standard");
    router.push(`/admin/fees?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-40">
        <Select
          label="Billing Month"
          value={period}
          options={options}
          onChange={(event) => apply({ unbilledPeriod: event.target.value })}
        />
      </div>
      <div className="w-40">
        <Select
          label="Standard"
          value={standard}
          options={standardOptions}
          placeholder="All Standards"
          onChange={(event) => apply({ standard: event.target.value })}
        />
      </div>
    </div>
  );
}
