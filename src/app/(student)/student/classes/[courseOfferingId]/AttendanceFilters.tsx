"use client";

import { useRouter } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function AttendanceFilters({
  courseOfferingId,
  status,
  month,
  monthOptions,
}: {
  courseOfferingId: string;
  status: string;
  month: string;
  monthOptions: SelectOption[];
}) {
  const router = useRouter();

  function go(next: { status?: string; month?: string }) {
    const params = new URLSearchParams({ tab: "attendance" });
    const nextStatus = next.status ?? status;
    const nextMonth = next.month ?? month;
    if (nextStatus) params.set("status", nextStatus);
    if (nextMonth) params.set("month", nextMonth);
    router.push(`/student/classes/${courseOfferingId}?${params.toString()}`, {
      scroll: false,
    });
  }

  const statusOptions: SelectOption[] = [
    { value: "PRESENT", label: "Present" },
    { value: "ABSENT", label: "Absent" },
    { value: "LATE", label: "Late" },
    { value: "EXCUSED", label: "Leave" },
  ];

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-40">
        <Select
          label="Status"
          value={status}
          onChange={(event) => go({ status: event.target.value })}
          placeholder="All Statuses"
          options={statusOptions}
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
