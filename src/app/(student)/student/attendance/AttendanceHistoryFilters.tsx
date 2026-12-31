"use client";

import { useRouter } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function AttendanceHistoryFilters({
  subject,
  month,
  subjectOptions,
  monthOptions,
}: {
  subject: string;
  month: string;
  subjectOptions: SelectOption[];
  monthOptions: SelectOption[];
}) {
  const router = useRouter();

  function go(next: { subject?: string; month?: string }) {
    const params = new URLSearchParams();
    const nextSubject = next.subject ?? subject;
    const nextMonth = next.month ?? month;
    if (nextSubject) params.set("subject", nextSubject);
    if (nextMonth) params.set("month", nextMonth);
    const query = params.toString();
    router.push(`/student/attendance${query ? `?${query}` : ""}`, {
      scroll: false,
    });
  }

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-40">
        <Select
          label="Subject"
          value={subject}
          onChange={(event) => go({ subject: event.target.value })}
          placeholder="All Subjects"
          options={subjectOptions}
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
