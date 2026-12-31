"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

export function ReservationGradeFilter({ grades }: { grades: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const grade = searchParams.get("grade") ?? "";

  return (
    <div className="w-40">
      <Select
        label="Standard"
        value={grade}
        options={grades.map((label) => ({ value: label, label }))}
        placeholder="All Standards"
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          if (event.target.value) params.set("grade", event.target.value);
          else params.delete("grade");
          router.push(`${pathname}?${params.toString()}`, { scroll: false });
        }}
      />
    </div>
  );
}
