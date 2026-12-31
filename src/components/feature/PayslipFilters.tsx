"use client";

import { useRouter } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function PayslipFilters({
  basePath,
  year,
  month,
  yearOptions,
  monthOptions,
}: {
  basePath: string;
  year: string;
  month: string;
  yearOptions: SelectOption[];
  monthOptions: SelectOption[];
}) {
  const router = useRouter();

  function go(next: { year?: string; month?: string }) {
    const params = new URLSearchParams();
    const nextYear = next.year ?? year;
    const nextMonth = next.month ?? month;
    if (nextYear) params.set("year", nextYear);
    if (nextMonth) params.set("month", nextMonth);
    const query = params.toString();
    router.push(`${basePath}${query ? `?${query}` : ""}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-32">
        <Select
          label="Year"
          value={year}
          onChange={(event) => go({ year: event.target.value })}
          placeholder="All Years"
          options={yearOptions}
        />
      </div>
      <div className="w-40">
        <Select
          label="Month"
          value={month}
          onChange={(event) => go({ month: event.target.value })}
          placeholder="All Months"
          options={monthOptions}
        />
      </div>
    </div>
  );
}
