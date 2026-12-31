"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

export function GradeLevelFilter({
  options,
}: {
  options: { code: string; label: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const active = searchParams.get("grade") ?? "";

  return (
    <div className="w-40">
      <Select
        label="Standard"
        value={active}
        options={options.map((option) => ({ value: option.code, label: option.label }))}
        placeholder="All Standards"
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          if (event.target.value) params.set("grade", event.target.value);
          else params.delete("grade");
          router.push(`?${params.toString()}`, { scroll: false });
        }}
      />
    </div>
  );
}
